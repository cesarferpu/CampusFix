import { useCallback, useEffect, useState } from 'react'
import './App.css'


function SidebarButton({ page, icon, activePage, onNavigate, children }) {
  return (
    <button
      className={`nav-item ${activePage === page ? 'active' : ''}`}
      onClick={() => onNavigate(page)}
    >
      <span>{icon}</span>
      {children}
    </button>
  )
}

function App() {
  const [requests, setRequests] = useState([])
  const [buildings, setBuildings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activePage, setActivePage] = useState('dashboard')
  const [technicians, setTechnicians] = useState([])
  const [selectedTechnicianId, setSelectedTechnicianId] = useState('')
  const [assigning, setAssigning] = useState(false)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [selectedRequest, setSelectedRequest] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [detailSuccess, setDetailSuccess] = useState('')
  const [statusUpdating, setStatusUpdating] = useState(false)

  const [commentText, setCommentText] = useState('')
  const [commentSubmitting, setCommentSubmitting] = useState(false)

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'OTHER',
    priority: 'NORMAL',
    roomId: ''
  })

  const [authToken, setAuthToken] = useState(
  () => localStorage.getItem('campusfix_token') || ''
)

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('campusfix_user')) || null
    } catch {
      return null
    }
  })
  const isRequester = currentUser?.role === 'REQUESTER'
  const isTechnician = currentUser?.role === 'TECHNICIAN'
  const isAdmin = currentUser?.role === 'ADMIN'
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)

  const authFetch = useCallback(async (url, options = {}) => {
    const headers = {
      ...(options.headers || {}),
      Authorization: `Bearer ${authToken}`
    }

    return fetch(url, {
      ...options,
      headers
    })
  }, [authToken])


  useEffect(() => {
    if (!authToken || !currentUser) {
      return
    }

    let cancelled = false

    async function loadData() {
      setLoading(true)
      setError('')

      try {
        const [r, b, t] = await Promise.all([
          authFetch('/api/requests'),
          authFetch('/api/buildings'),
          authFetch('/api/users/technicians')
        ])

        if (!r.ok || !b.ok || !t.ok) {
          throw new Error('Could not load data')
        }

        const requestsData = await r.json()
        const buildingsData = await b.json()
        const techniciansData = await t.json()

        if (cancelled) return

        setRequests(requestsData)
        setBuildings(buildingsData)
        setTechnicians(techniciansData)

        const firstRoom = buildingsData
          .flatMap(building => building.rooms || [])[0]

        if (firstRoom) {
          setFormData(current => ({
            ...current,
            roomId: String(firstRoom.id)
          }))
        }

      } catch (err) {
        if (!cancelled) {
          setError(err.message)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadData()

    return () => {
      cancelled = true
    }
  }, [authFetch, authToken, currentUser])
  const rooms = buildings.flatMap(building =>
    (building.rooms || []).map(room => ({
      ...room,
      buildingName: building.name
    }))
  )

  const openRequests = requests.filter(
    r => r.status !== 'RESOLVED'
  ).length

  const assignedRequests = requests.filter(
    r => ['ASSIGNED', 'IN_PROGRESS'].includes(r.status)
  ).length

  const resolvedRequests = requests.filter(
    r => r.status === 'RESOLVED'
  ).length

  const filteredRequests = requests.filter(request => {
    const term = search.toLowerCase()

    const matchesSearch = [
      request.title,
      request.description,
      request.room?.number,
      request.room?.building?.name,
      request.requester?.name,
      request.assignedTo?.name
    ].some(value => (value || '').toLowerCase().includes(term))

    const matchesStatus =
      statusFilter === 'ALL' || request.status === statusFilter

    return matchesSearch && matchesStatus
  })

  function formatDate(date) {
    if (!date) return '—'

    return new Date(date).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    })
  }

  function formatDateTime(date) {
    if (!date) return '—'

    return new Date(date).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  async function openRequestDetails(requestId) {
    setActivePage('details')
    setDetailLoading(true)
    setDetailError('')
    setDetailSuccess('')
    setCommentText('')
    setSelectedRequest(null)

    try {
      const response = await authFetch(`/api/requests/${requestId}`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Could not load request')
      }

      setSelectedRequest(data)

      setSelectedTechnicianId(
        data.assignedToId ? String(data.assignedToId) : ''
      )

    } catch (err) {
      setDetailError(err.message)
    } finally {
      setDetailLoading(false)
    }
  }


  async function handleStatusChange(e) {
    const newStatus = e.target.value

    setStatusUpdating(true)
    setDetailError('')
    setDetailSuccess('')

    try {
      const response = await authFetch(
        `/api/requests/${selectedRequest.id}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ status: newStatus })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Could not update status')
      }

      setSelectedRequest(current => ({
        ...current,
        ...data,
        comments: current.comments || []
      }))

      setRequests(current =>
        current.map(request =>
          request.id === data.id
            ? { ...request, ...data }
            : request
        )
      )

      setDetailSuccess('Request status updated successfully!')
    } catch (err) {
      setDetailError(err.message)
    } finally {
      setStatusUpdating(false)
    }
  }


  async function handleAssignTechnician() {
    if (!selectedTechnicianId) return

    setAssigning(true)
    setDetailError('')
    setDetailSuccess('')

    try {
      const response = await authFetch(
        `/api/requests/${selectedRequest.id}/assign`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            assignedToId: Number(selectedTechnicianId)
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Could not assign technician')
      }

      setSelectedRequest(current => ({
        ...current,
        ...data,
        comments: current.comments || []
      }))

      setRequests(current =>
        current.map(request =>
          request.id === data.id
            ? { ...request, ...data }
            : request
        )
      )

      setSelectedTechnicianId(String(data.assignedToId))

      setDetailSuccess('Technician assigned successfully!')
    } catch (err) {
      setDetailError(err.message)
    } finally {
      setAssigning(false)
    }
  }


  async function handleAddComment(e) {
    e.preventDefault()

    if (!commentText.trim()) return

    setCommentSubmitting(true)
    setDetailError('')
    setDetailSuccess('')

    try {
      const response = await authFetch(
        `/api/requests/${selectedRequest.id}/comments`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            content: commentText,
            authorId: currentUser.id
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Could not add comment')
      }

      setSelectedRequest(current => ({
        ...current,
        comments: [...(current.comments || []), data],
        _count: {
          ...current._count,
          comments: (current._count?.comments || 0) + 1
        }
      }))

      setCommentText('')
      setDetailSuccess('Comment added successfully!')
    } catch (err) {
      setDetailError(err.message)
    } finally {
      setCommentSubmitting(false)
    }
  }



  async function handleLogin(e) {
    e.preventDefault()

    setLoginError('')
    setLoginLoading(true)

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Login failed')
      }

      localStorage.setItem('campusfix_token', data.token)
      localStorage.setItem('campusfix_user', JSON.stringify(data.user))

      setAuthToken(data.token)
      setCurrentUser(data.user)
      setLoginPassword('')

    } catch (err) {
      setLoginError(err.message)
    } finally {
      setLoginLoading(false)
    }
  }

  function handleLogout() {
    localStorage.removeItem('campusfix_token')
    localStorage.removeItem('campusfix_user')

    setAuthToken('')
    setCurrentUser(null)
    setSelectedRequest(null)
    setActivePage('dashboard')
  }

  function handleFormChange(e) {
    const { name, value } = e.target

    setFormData(current => ({
      ...current,
      [name]: value
    }))
  }

  async function handleCreateRequest(e) {
    e.preventDefault()
    setFormError('')
    setSubmitting(true)

    try {
      const response = await authFetch('/api/requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...formData,
          roomId: Number(formData.roomId),
          requesterId: currentUser.id
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Could not create request')
      }

      setRequests(current => [data, ...current])

      setFormData({
        title: '',
        description: '',
        category: 'OTHER',
        priority: 'NORMAL',
        roomId: rooms[0] ? String(rooms[0].id) : ''
      })

      setSuccessMessage('Maintenance request created successfully!')
      setActivePage('requests')
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }


  if (!authToken || !currentUser) {
    return (
      <div className="login-page">
        <form className="login-card" onSubmit={handleLogin}>

          <div className="login-brand">
            <div className="brand-icon">C</div>
            <h1>CampusFix</h1>
            <p>Campus Maintenance Management</p>
          </div>

          <div className="login-heading">
            <h2>Welcome back</h2>
            <p>Sign in to access your account.</p>
          </div>

          <div className="form-field">
            <label>Email address</label>
            <input
              type="email"
              placeholder="Enter your email"
              value={loginEmail}
              onChange={e => setLoginEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label>Password</label>
            <input
              type="password"
              placeholder="Enter your password"
              value={loginPassword}
              onChange={e => setLoginPassword(e.target.value)}
              required
            />
          </div>

          {loginError && (
            <div className="error-message">
              {loginError}
            </div>
          )}

          <button
            type="submit"
            className="primary-button login-button"
            disabled={loginLoading}
          >
            {loginLoading ? 'Signing in...' : 'Sign in'}
          </button>

          <div className="login-footer">
            CampusFix · University Maintenance System
          </div>

        </form>
      </div>
    )
  }


  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">C</div>
          <div>
            <h2>CampusFix</h2>
            <span>Campus Management</span>
          </div>
        </div>

        <div className="nav-section">
          <p className="nav-label">MAIN MENU</p>

          <SidebarButton
            page="dashboard"
            icon="▦"
            activePage={activePage}
            onNavigate={setActivePage}
          >       
            Dashboard
          </SidebarButton>

          <SidebarButton
            page="requests"
            icon="▤"
            activePage={activePage}
            onNavigate={setActivePage}
          >
            Maintenance Requests
          </SidebarButton>
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-status">
            <span className="status-dot"></span>
            CampusFix system
            <small>Local environment</small>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="breadcrumb">
              Pages / {
                activePage === 'dashboard'
                  ? 'Dashboard'
                  : activePage === 'requests'
                    ? 'Maintenance Requests'
                    : activePage === 'newRequest'
                      ? 'New Request'
                      : 'Request Details'
              }
            </span>

            <h1>
              {
                activePage === 'dashboard'
                  ? 'Dashboard'
                  : activePage === 'requests'
                    ? 'Maintenance Requests'
                    : activePage === 'newRequest'
                      ? 'New Maintenance Request'
                      : 'Request Details'
              }
            </h1>
          </div>

          <div className="topbar-right">
            <span className="date-label">
              {new Date().toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'long',
                year: 'numeric'
              })}
            </span>
            <div className="user-session">
              <div className="avatar">
                {currentUser.name.charAt(0).toUpperCase()}
              </div>

              <div className="user-session-info">
                <strong>{currentUser.name}</strong>
                <small>{currentUser.role}</small>
              </div>

              <button
                className="logout-button"
                onClick={handleLogout}
              >
                Log out
              </button>
            </div>
          </div>
        </header>

        {loading ? (
          <p className="message">Loading data...</p>
        ) : error ? (
          <div className="error-message">{error}</div>
        ) : activePage === 'dashboard' ? (
          <>
            <section className="welcome">
              <div>
                <h2>Welcome to CampusFix</h2>
                <p>Manage campus maintenance requests in one place.</p>
              </div>
              <div className="welcome-icon">⌂</div>
            </section>

            <section className="stats-grid">
              <div className="stat-card">
                <div className="stat-top">
                  <span>Total requests</span>
                  <span className="stat-icon blue">▤</span>
                </div>
                <h2>{requests.length}</h2>
                <p>All maintenance requests</p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Open requests</span>
                  <span className="stat-icon orange">◷</span>
                </div>
                <h2>{openRequests}</h2>
                <p>Requests not yet resolved</p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Assigned / In progress</span>
                  <span className="stat-icon purple">⚙</span>
                </div>
                <h2>{assignedRequests}</h2>
                <p>Currently being handled</p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Resolved</span>
                  <span className="stat-icon green">✓</span>
                </div>
                <h2>{resolvedRequests}</h2>
                <p>Completed requests</p>
              </div>
            </section>

            <section className="content-grid">
              <div className="panel requests-panel">
                <div className="panel-header">
                  <div>
                    <h3>Recent maintenance requests</h3>
                    <p>Latest reported problems on campus</p>
                  </div>
                  <span className="count-label">
                    {requests.length} requests
                  </span>
                </div>

                {requests.slice(0, 5).map(request => (
                  <div className="request-row" key={request.id}>
                    <div className="request-symbol">!</div>

                    <div className="request-info">
                      <strong>{request.title}</strong>
                      <span>
                        {request.room?.building?.name} · Room {request.room?.number}
                      </span>
                      <small>
                        Reported by {request.requester?.name} · {formatDate(request.createdAt)}
                      </small>
                    </div>

                    <span className={`status-badge ${request.status.toLowerCase()}`}>
                      {request.status.replace('_', ' ')}
                    </span>

                    <button
                      className="text-button"
                      onClick={() => openRequestDetails(request.id)}
                    >
                      View
                    </button>
                  </div>
                ))}
              </div>

              <div className="panel buildings-panel">
                <div className="panel-header">
                  <div>
                    <h3>Campus buildings</h3>
                    <p>Registered locations</p>
                  </div>
                </div>

                <div className="building-count">
                  <span className="building-icon">⌂</span>
                  <div>
                    <h2>{buildings.length}</h2>
                    <p>Registered buildings</p>
                  </div>
                </div>

                {buildings.map(building => (
                  <div className="building-row" key={building.id}>
                    <div>
                      <strong>{building.name}</strong>
                      <span>{building.address}</span>
                    </div>
                    <span className="building-arrow">›</span>
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : activePage === 'requests' ? (
          <section className="panel all-requests">
            <div className="panel-header">
              <div>
                <h3>All maintenance requests</h3>
                <p>View and search reported campus problems</p>
              </div>
              {(isRequester || isAdmin) && (
                <button
                  className="primary-button"
                  onClick={() => {
                    setFormError('')
                    setSuccessMessage('')
                    setActivePage('newRequest')
                  }}
                >
                  + New Request
                </button>
              )}
            </div>

            {successMessage && (
              <div className="success-message">
                ✓ {successMessage}
              </div>
            )}

            <div className="request-tools">
              <input
                type="text"
                placeholder="Search requests, buildings or users..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />

              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All statuses</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="ASSIGNED">Assigned</option>
                <option value="IN_PROGRESS">In progress</option>
                <option value="RESOLVED">Resolved</option>
              </select>
            </div>

            <span className="count-label">
              {filteredRequests.length} requests
            </span>

            {filteredRequests.length === 0 ? (
              <p className="empty-message">
                No requests match your search.
              </p>
            ) : (
              <div className="table-wrapper">
                <table className="requests-table">
                  <thead>
                    <tr>
                      <th>REQUEST</th>
                      <th>LOCATION</th>
                      <th>REQUESTER</th>
                      <th>ASSIGNED TO</th>
                      <th>PRIORITY</th>
                      <th>STATUS</th>
                      <th>DATE</th>
                      <th></th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredRequests.map(request => (
                      <tr key={request.id}>
                        <td>
                          <strong>{request.title}</strong>
                          <small>{request.category}</small>
                        </td>

                        <td>
                          {request.room?.building?.name || '—'}
                          <small>Room {request.room?.number || '—'}</small>
                        </td>

                        <td>{request.requester?.name || '—'}</td>

                        <td>{request.assignedTo?.name || 'Unassigned'}</td>

                        <td>
                          <span className={`priority-badge ${request.priority?.toLowerCase()}`}>
                            {request.priority || '—'}
                          </span>
                        </td>

                        <td>
                          <span className={`status-badge ${request.status.toLowerCase()}`}>
                            {request.status.replace('_', ' ')}
                          </span>
                        </td>

                        <td>{formatDate(request.createdAt)}</td>

                        <td>
                          <button
                            className="text-button"
                            onClick={() => openRequestDetails(request.id)}
                          >
                            View details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : activePage === 'newRequest' ? (
          <section className="panel form-panel">
            <div className="panel-header">
              <div>
                <h3>Report a maintenance problem</h3>
                <p>Fill in the information about the issue.</p>
              </div>

              <button
                className="secondary-button"
                onClick={() => setActivePage('requests')}
              >
                Back
              </button>
            </div>

            <form onSubmit={handleCreateRequest}>
              <div className="request-form-grid">
                <div className="form-field full-width">
                  <label>Request title</label>
                  <input
                    name="title"
                    type="text"
                    placeholder="Example: Projector not working"
                    value={formData.title}
                    onChange={handleFormChange}
                    minLength={3}
                    maxLength={120}
                    required
                  />
                </div>

                <div className="form-field full-width">
                  <label>Description</label>
                  <textarea
                    name="description"
                    placeholder="Describe the problem and provide useful details..."
                    value={formData.description}
                    onChange={handleFormChange}
                    minLength={5}
                    maxLength={2000}
                    rows={5}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Category</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleFormChange}
                    required
                  >
                    <option value="ELECTRICITY">Electricity</option>
                    <option value="PLUMBING">Plumbing</option>
                    <option value="CLEANING">Cleaning</option>
                    <option value="FURNITURE">Furniture</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>

                <div className="form-field">
                  <label>Priority</label>
                  <select
                    name="priority"
                    value={formData.priority}
                    onChange={handleFormChange}
                    required
                  >
                    <option value="LOW">Low</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                  </select>
                </div>

                <div className="form-field full-width">
                  <label>Building and room</label>
                  <select
                    name="roomId"
                    value={formData.roomId}
                    onChange={handleFormChange}
                    required
                  >
                    <option value="">Select a room</option>
                    {rooms.map(room => (
                      <option key={room.id} value={room.id}>
                        {room.buildingName} - Room {room.number}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formError && (
                <div className="error-message form-feedback">
                  {formError}
                </div>
              )}

              <div className="form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setActivePage('requests')}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={submitting || rooms.length === 0}
                >
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </section>
        ) : (
          detailLoading ? (
            <p className="message">Loading request details...</p>
          ) : detailError && !selectedRequest ? (
            <div className="error-message">{detailError}</div>
          ) : selectedRequest ? (
            <section className="detail-layout">
              <div className="panel detail-main">
                <div className="panel-header">
                  <div>
                    <h3>Request #{selectedRequest.id}</h3>
                    <p>Maintenance request information</p>
                  </div>

                  <button
                    className="secondary-button"
                    onClick={() => setActivePage('requests')}
                  >
                    ← Back to requests
                  </button>
                </div>

                <div className="detail-title-row">
                  <div>
                    <h2>{selectedRequest.title}</h2>
                    <span className="detail-date">
                      Created {formatDateTime(selectedRequest.createdAt)}
                    </span>
                  </div>

                  <span className={`status-badge ${selectedRequest.status.toLowerCase()}`}>
                    {selectedRequest.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="detail-section">
                  <h4>Description</h4>
                  <p className="detail-description">
                    {selectedRequest.description}
                  </p>
                </div>

                <div className="detail-section">
                  <h4>Request information</h4>

                  <div className="detail-info-grid">
                    <div className="detail-info-item">
                      <span>Category</span>
                      <strong>{selectedRequest.category}</strong>
                    </div>

                    <div className="detail-info-item">
                      <span>Priority</span>
                      <strong>{selectedRequest.priority}</strong>
                    </div>

                    <div className="detail-info-item">
                      <span>Building</span>
                      <strong>{selectedRequest.room?.building?.name || '—'}</strong>
                    </div>

                    <div className="detail-info-item">
                      <span>Room</span>
                      <strong>{selectedRequest.room?.number || '—'}</strong>
                    </div>

                    <div className="detail-info-item">
                      <span>Floor</span>
                      <strong>{selectedRequest.room?.floor ?? '—'}</strong>
                    </div>

                    <div className="detail-info-item">
                      <span>Last updated</span>
                      <strong>{formatDateTime(selectedRequest.updatedAt)}</strong>
                    </div>
                  </div>
                </div>

                <div className="detail-section">
                  <h4>People involved</h4>

                  <div className="people-grid">
                    <div className="person-card">
                      <span>REQUESTER</span>
                      <strong>{selectedRequest.requester?.name || '—'}</strong>
                      <small>{selectedRequest.requester?.email || ''}</small>
                    </div>

                    <div className="person-card">
                      <span>ASSIGNED TECHNICIAN</span>
                      <strong>{selectedRequest.assignedTo?.name || 'Unassigned'}</strong>
                      <small>{selectedRequest.assignedTo?.email || ''}</small>
                    </div>
                  </div>
                </div>
              </div>

              <div className="detail-side">    
                {(isTechnician || isAdmin) && (
                  <div className="panel status-panel">
                    <h3>Manage status</h3>
                    <p>Update the current request status.</p>

                    <label htmlFor="request-status">Current status</label>

                    <select
                      id="request-status"
                      value={selectedRequest.status}
                      onChange={handleStatusChange}
                      disabled={statusUpdating}
                    >
                      <option value="SUBMITTED">Submitted</option>
                      <option value="ASSIGNED">Assigned</option>
                      <option value="IN_PROGRESS">In progress</option>
                      <option value="RESOLVED">Resolved</option>
                    </select>

                    {statusUpdating && (
                      <small className="field-help">Updating status...</small>
                    )}

                    {isAdmin && (
                      <>
                        <div className="assignment-divider" />

                        <label htmlFor="assigned-technician">
                          Assign technician
                        </label>

                        <select
                          id="assigned-technician"
                          value={selectedTechnicianId}
                          onChange={e => setSelectedTechnicianId(e.target.value)}
                        >
                          <option value="">Select a technician</option>

                          {technicians.map(technician => (
                            <option key={technician.id} value={technician.id}>
                              {technician.name}
                            </option>
                          ))}
                        </select>

                        <button
                          className="primary-button assignment-button"
                          onClick={handleAssignTechnician}
                          disabled={
                            assigning ||
                            !selectedTechnicianId ||
                            Number(selectedTechnicianId) === selectedRequest.assignedToId
                          }
                        >
                          {assigning ? 'Assigning...' : 'Assign technician'}
                        </button>

                        {selectedRequest.assignedTo && (
                          <small className="assignment-current">
                            Currently assigned to: {selectedRequest.assignedTo.name}
                          </small>
                        )}
                      </>
                    )}
              </div>
              )}



                <div className="panel comments-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Comments</h3>
                      <p>
                        {selectedRequest.comments?.length || 0} comments
                      </p>
                    </div>
                  </div>

                  <div className="comments-list">
                    {selectedRequest.comments?.length ? (
                      selectedRequest.comments.map(comment => (
                        <div className="comment-item" key={comment.id}>
                          <div className="comment-avatar">
                            {(comment.author?.name || 'U').charAt(0)}
                          </div>

                          <div className="comment-content">
                            <div className="comment-heading">
                              <strong>{comment.author?.name || 'User'}</strong>
                              <span>{comment.author?.role || ''}</span>
                            </div>

                            <p>{comment.content}</p>

                            <small>{formatDateTime(comment.createdAt)}</small>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="empty-message">
                        No comments yet. Start the conversation.
                      </p>
                    )}
                  </div>

                  <form onSubmit={handleAddComment} className="comment-form">
                    <label htmlFor="new-comment">Add a comment</label>

                    <textarea
                      id="new-comment"
                      value={commentText}
                      onChange={e => setCommentText(e.target.value)}
                      placeholder="Write a comment..."
                      maxLength={1000}
                      rows={3}
                      required
                    />

                    <button
                      type="submit"
                      className="primary-button"
                      disabled={commentSubmitting || !commentText.trim()}
                    >
                      {commentSubmitting ? 'Sending...' : 'Send comment'}
                    </button>
                  </form>
                </div>
              </div>

              {detailError && (
                <div className="error-message detail-feedback">
                  {detailError}
                </div>
              )}

              {detailSuccess && (
                <div className="success-message detail-feedback">
                  ✓ {detailSuccess}
                </div>
              )}
            </section>
          ) : null
        )}

        <footer className="footer">
          CampusFix · Maintenance Management System
          <span>Developed for Software Development Laboratory</span>
        </footer>
      </main>
    </div>
  )
}

export default App
