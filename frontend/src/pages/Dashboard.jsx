import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  PlusCircle, Play, RefreshCw, FileText, Terminal, 
  CheckCircle2, XCircle, AlertCircle, Loader2, LogOut, 
  Calendar, Cpu, FileCode, Check, Eye
} from 'lucide-react';

const Dashboard = () => {
  const { user, logout, authenticatedFetch } = useAuth();
  
  // Tasks state
  const [tasks, setTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  
  // Task form state
  const [title, setTitle] = useState('');
  const [inputText, setInputText] = useState('');
  const [operation, setOperation] = useState('uppercase');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formSuccess, setFormSuccess] = useState('');
  
  // Selected task for log modal
  const [selectedTask, setSelectedTask] = useState(null);
  const [fetchingLogs, setFetchingLogs] = useState(false);
  const [logsModalOpen, setLogsModalOpen] = useState(false);
  
  // Smart polling reference
  const pollingTimerRef = useRef(null);

  // Fetch tasks list
  const fetchTasks = async (showLoader = false) => {
    if (showLoader) setLoadingTasks(true);
    try {
      const response = await authenticatedFetch('/tasks');
      const data = await response.json();
      if (response.ok) {
        setTasks(data.tasks);
        setErrorMsg('');
      } else {
        setErrorMsg(data.error || 'Failed to fetch tasks.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Network disruption while loading tasks.');
    } finally {
      if (showLoader) setLoadingTasks(false);
    }
  };

  // Run initial fetch
  useEffect(() => {
    fetchTasks(true);
    return () => {
      if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
    };
  }, []);

  // Smart Polling: Poll every 3 seconds ONLY if there are active (pending/running) tasks
  useEffect(() => {
    const hasActiveTasks = tasks.some(t => t.status === 'pending' || t.status === 'running');
    
    // Clear any previous interval first
    if (pollingTimerRef.current) {
      clearInterval(pollingTimerRef.current);
      pollingTimerRef.current = null;
    }

    if (hasActiveTasks) {
      pollingTimerRef.current = setInterval(() => {
        fetchTasks(false);
        // If a task modal is currently open and active, refresh its details too
        if (logsModalOpen && selectedTask && (selectedTask.status === 'pending' || selectedTask.status === 'running')) {
          refreshSelectedTaskLogs(selectedTask._id);
        }
      }, 3000);
    }

    return () => {
      if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
    };
  }, [tasks, logsModalOpen, selectedTask]);

  // Refresh logs inside the open modal
  const refreshSelectedTaskLogs = async (taskId) => {
    try {
      const response = await authenticatedFetch(`/tasks/${taskId}`);
      const data = await response.json();
      if (response.ok) {
        setSelectedTask(data.task);
      }
    } catch (err) {
      console.error('Failed to auto-refresh modal logs:', err);
    }
  };

  // Open task logs modal
  const handleOpenLogs = async (taskId) => {
    setFetchingLogs(true);
    setLogsModalOpen(true);
    try {
      const response = await authenticatedFetch(`/tasks/${taskId}`);
      const data = await response.json();
      if (response.ok) {
        setSelectedTask(data.task);
      } else {
        alert(data.error || 'Failed to retrieve task details.');
        setLogsModalOpen(false);
      }
    } catch (err) {
      alert(err.message || 'Error fetching task logs.');
      setLogsModalOpen(false);
    } finally {
      setFetchingLogs(false);
    }
  };

  // Close task logs modal
  const handleCloseLogs = () => {
    setLogsModalOpen(false);
    setSelectedTask(null);
  };

  // Submit task creation
  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!title || !inputText) {
      setErrorMsg('Please enter both title and input text.');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg('');
      setFormSuccess('');

      const response = await authenticatedFetch('/tasks', {
        method: 'POST',
        body: JSON.stringify({ title, inputText, operation }),
      });

      const data = await response.json();
      
      if (response.ok) {
        setTitle('');
        setInputText('');
        setFormSuccess('Task initialized and queued successfully!');
        fetchTasks(false); // Quick update
        
        // Clear success message after 3 seconds
        setTimeout(() => setFormSuccess(''), 3000);
      } else {
        setErrorMsg(data.error || 'Failed to execute task.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to queue task.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Format creation timestamp
  const formatDate = (isoString) => {
    const d = new Date(isoString);
    return d.toLocaleDateString(undefined, { 
      month: 'short', 
      day: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit',
      second: '2-digit'
    });
  };

  // Map operation slug to user friendly string
  const getOpLabel = (op) => {
    const ops = {
      uppercase: 'Uppercase',
      lowercase: 'Lowercase',
      reverse: 'Reverse String',
      word_count: 'Word Count'
    };
    return ops[op] || op;
  };

  return (
    <>
      {/* Dynamic Navbar */}
      <nav className="navbar">
        <div className="navbar-container">
          <a href="/" className="navbar-brand" onClick={(e) => e.preventDefault()}>
            <span className="logo-icon">🔮</span>
            <span>AI <span className="gradient-text">Orchestrator</span></span>
          </a>
          <div className="navbar-menu">
            <span className="user-email">{user?.email}</span>
            <button onClick={logout} className="btn btn-secondary btn-icon" title="Logout">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </nav>

      {/* Main Workspace */}
      <div className="dashboard-container">
        
        {/* Left Side: Create Task Form */}
        <section className="glass-card task-creator-panel">
          <h2 style={{ marginBottom: '6px', fontSize: '1.4rem' }}>Create AI Task</h2>
          <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.9rem', marginBottom: '24px' }}>
            Submit structured data and choose background execution models.
          </p>

          {formSuccess && (
            <div className="auth-error" style={{ background: 'rgba(16, 185, 129, 0.1)', borderColor: 'rgba(16, 185, 129, 0.2)', color: 'hsl(var(--success))' }}>
              <Check size={18} />
              <span>{formSuccess}</span>
            </div>
          )}

          <form onSubmit={handleCreateTask}>
            <div className="input-group">
              <label className="input-label" htmlFor="task-title">Task Title</label>
              <input
                id="task-title"
                type="text"
                className="text-input"
                placeholder="e.g. Reverse user comments payload"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                disabled={isSubmitting}
              />
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="task-op">Processing Operation</label>
              <select
                id="task-op"
                className="select-input"
                value={operation}
                onChange={(e) => setOperation(e.target.value)}
                disabled={isSubmitting}
              >
                <option value="uppercase">Convert to Uppercase</option>
                <option value="lowercase">Convert to Lowercase</option>
                <option value="reverse">Reverse String Sequence</option>
                <option value="word_count">Compute Word Count</option>
              </select>
            </div>

            <div className="input-group" style={{ marginBottom: '28px' }}>
              <label className="input-label" htmlFor="task-text">Input Text / Payload</label>
              <textarea
                id="task-text"
                className="textarea-input"
                placeholder="Enter raw text here to be processed asynchronously by PyWorker replicas..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                required
                disabled={isSubmitting}
              />
            </div>

            <button 
              type="submit" 
              className="btn btn-primary" 
              style={{ width: '100%', padding: '14px' }}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="spinning-icon" size={18} />
                  <span>Enqueueing...</span>
                </>
              ) : (
                <>
                  <Play size={16} />
                  <span>Run Model Job</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Right Side: Task Grid / History */}
        <section className="glass-card task-list-panel">
          <div className="panel-header">
            <div>
              <h2 style={{ fontSize: '1.4rem' }}>Execution Records</h2>
              <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.85rem' }}>
                Monitors status updates and logs across nodes.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              {tasks.some(t => t.status === 'pending' || t.status === 'running') && (
                <div className="refresh-indicator">
                  <span className="pulse-dot"></span>
                  <span>Syncing Live</span>
                </div>
              )}
              
              <button 
                onClick={() => fetchTasks(true)} 
                className="btn btn-secondary btn-icon"
                title="Force refresh list"
                disabled={loadingTasks}
              >
                <RefreshCw className={loadingTasks ? "spinning-icon" : ""} size={16} />
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="auth-error">
              <AlertCircle size={18} />
              <span>{errorMsg}</span>
            </div>
          )}

          {loadingTasks ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '40px' }}>
              <Loader2 className="spinning-icon" color="#6366f1" size={32} />
              <p style={{ marginTop: '12px', color: 'hsl(var(--text-muted))', fontSize: '0.9rem' }}>Loading active job records...</p>
            </div>
          ) : tasks.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">🔮</div>
              <h3>No tasks found</h3>
              <p style={{ marginTop: '8px', fontSize: '0.9rem' }}>Your task deployment history is empty. Submit a new task payload using the form on the left.</p>
            </div>
          ) : (
            <div className="tasks-grid">
              {tasks.map((task) => (
                <div key={task._id} className="task-item-card">
                  <div className="task-card-main">
                    <div className="task-card-title-row">
                      <span className="task-title">{task.title}</span>
                      <span className="task-op-badge">{getOpLabel(task.operation)}</span>
                    </div>
                    
                    <div className="task-meta">
                      <span>Submitted: {formatDate(task.createdAt)}</span>
                    </div>
                  </div>

                  <div className="task-card-actions">
                    {/* Status Badge */}
                    {task.status === 'pending' && (
                      <span className="status-badge pending">
                        <Loader2 className="spinning-icon" size={14} />
                        Pending
                      </span>
                    )}
                    {task.status === 'running' && (
                      <span className="status-badge running">
                        <Loader2 className="spinning-icon" size={14} />
                        Running
                      </span>
                    )}
                    {task.status === 'success' && (
                      <span className="status-badge success">
                        <CheckCircle2 size={14} />
                        Success
                      </span>
                    )}
                    {task.status === 'failed' && (
                      <span className="status-badge failed">
                        <XCircle size={14} />
                        Failed
                      </span>
                    )}

                    {/* View Logs Button */}
                    <button 
                      onClick={() => handleOpenLogs(task._id)}
                      className="btn btn-secondary btn-icon"
                      title="Inspect Logs & Result"
                      style={{ padding: '6px 10px', display: 'flex', gap: '6px', fontSize: '0.8rem' }}
                    >
                      <Terminal size={14} />
                      <span>Console</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Terminal Logs Modal */}
      {logsModalOpen && (
        <div className="modal-overlay" onClick={handleCloseLogs}>
          <div className="glass-card modal-content" onClick={(e) => e.stopPropagation()}>
            
            <div className="modal-header">
              <div className="modal-header-title">
                <span className="terminal-indicator"></span>
                <span style={{ fontWeight: 700, fontSize: '1.1rem' }}>🔮 Pod Telemetry Console</span>
              </div>
              <button className="modal-close-btn" onClick={handleCloseLogs}>
                <XCircle size={20} />
              </button>
            </div>

            <div className="modal-body">
              {fetchingLogs ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px' }}>
                  <Loader2 className="spinning-icon" color="#06b6d4" size={32} />
                  <p style={{ marginTop: '12px', color: 'hsl(var(--text-muted))', fontSize: '0.9rem' }}>Fetching pod traces...</p>
                </div>
              ) : selectedTask ? (
                <>
                  {/* Task Meta details */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', fontSize: '0.85rem' }}>
                    <div>
                      <strong style={{ color: 'hsl(var(--text-muted))' }}>Job Name:</strong>
                      <div style={{ marginTop: '4px', wordBreak: 'break-all' }}>{selectedTask.title}</div>
                    </div>
                    <div>
                      <strong style={{ color: 'hsl(var(--text-muted))' }}>Operation:</strong>
                      <div style={{ marginTop: '4px' }}>{getOpLabel(selectedTask.operation)}</div>
                    </div>
                    <div>
                      <strong style={{ color: 'hsl(var(--text-muted))' }}>Record ID:</strong>
                      <div style={{ marginTop: '4px', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>{selectedTask._id}</div>
                    </div>
                    <div>
                      <strong style={{ color: 'hsl(var(--text-muted))' }}>Task Status:</strong>
                      <div style={{ marginTop: '4px' }}>
                        <span style={{ 
                          textTransform: 'uppercase', 
                          fontWeight: 800, 
                          color: selectedTask.status === 'success' ? 'hsl(var(--success))' :
                                 selectedTask.status === 'failed' ? 'hsl(var(--failed))' :
                                 selectedTask.status === 'running' ? 'hsl(var(--running))' : 'hsl(var(--pending))'
                        }}>
                          {selectedTask.status}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Terminal console */}
                  <div className="terminal-window">
                    <div className="terminal-titlebar">
                      <div className="terminal-dots">
                        <span className="terminal-dot red"></span>
                        <span className="terminal-dot yellow"></span>
                        <span className="terminal-dot green"></span>
                      </div>
                      <span>orchestrator@py-worker-node</span>
                      <span>UTF-8</span>
                    </div>

                    <div className="terminal-logs">
                      <div className="log-line prompt">cat /var/log/tasks/{selectedTask._id}.log</div>
                      
                      {selectedTask.logs && selectedTask.logs.map((log, idx) => {
                        let logClass = "log-line";
                        if (log.includes("Error") || log.includes("failed")) {
                          logClass = "log-line system";
                        } else if (log.includes("success") || log.includes("completed")) {
                          logClass = "log-line success";
                        }
                        return (
                          <div key={idx} className={logClass}>
                            {log}
                          </div>
                        );
                      })}

                      {(selectedTask.status === 'pending' || selectedTask.status === 'running') ? (
                        <div className="terminal-prompt-line">
                          <span style={{ color: 'hsl(var(--secondary))' }}>$</span>
                          <span style={{ color: '#38bdf8' }}>processing_task_daemon --active...</span>
                          <span className="terminal-cursor"></span>
                        </div>
                      ) : (
                        <div className="terminal-prompt-line">
                          <span style={{ color: 'hsl(var(--secondary))' }}>$</span>
                          <span className="terminal-cursor"></span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Output Result box */}
                  <div className="modal-result-section">
                    <span className="modal-result-label">Processed Output</span>
                    {selectedTask.status === 'pending' || selectedTask.status === 'running' ? (
                      <div className="modal-result-content" style={{ color: 'hsl(var(--text-muted))', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Loader2 className="spinning-icon" size={16} />
                        <span>Awaiting worker execution results...</span>
                      </div>
                    ) : selectedTask.status === 'failed' ? (
                      <div className="modal-result-content" style={{ color: 'hsl(var(--failed))', background: 'rgba(239, 68, 68, 0.05)', borderColor: 'rgba(239, 68, 68, 0.1)' }}>
                        Execution aborted. Check the log buffer above for error details.
                      </div>
                    ) : (
                      <div className="modal-result-content">
                        {selectedTask.result}
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>

          </div>
        </div>
      )}
    </>
  );
};

export default Dashboard;
