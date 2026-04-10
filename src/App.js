import React, { useState, useEffect } from 'react';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import ru from 'date-fns/locale/ru';
import { tasksApi } from './api';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import './App.css';
import axios from 'axios';

const API_URL = 'https://cj175250.tw1.ru/api';

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // для отправки cookies
  headers: { 'Content-Type': 'application/json' }
});

const localizer = dateFnsLocalizer({ format, parse, startOfWeek, getDay, locales: { ru } });

function App() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTask, setSelectedTask] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => { loadTasks(); }, []);

  const loadTasks = async () => {
    try {
      const { data } = await tasksApi.getAll();
      setTasks(data);
    } catch (error) {
      console.error('Ошибка загрузки:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async (id) => {
    await tasksApi.complete(id);
    loadTasks();
  };

  const handleDragDrop = async (eventId, newDate) => {
    await tasksApi.dragDrop(eventId, newDate.toISOString());
    loadTasks();
  };

  const handleQuickAdd = async () => {
    if (!newTaskTitle.trim()) return;
    await tasksApi.create({
      title: newTaskTitle,
      deadline: new Date().toISOString(),
      priority: 'medium'
    });
    setNewTaskTitle('');
    loadTasks();
  };

  const events = tasks.map(task => ({
    id: task.id,
    title: task.title,
    start: new Date(task.deadline),
    end: new Date(new Date(task.deadline).getTime() + 60 * 60 * 1000),
    extendedProps: { ...task }
  }));

  const eventStyleGetter = (event) => {
    const { status, priority, is_overdue } = event.extendedProps;
    if (status === 'completed') return { style: { backgroundColor: '#28a745' } };
    if (is_overdue) return { style: { backgroundColor: '#dc3545' } };
    if (priority === 'critical') return { style: { backgroundColor: '#dc3545' } };
    if (priority === 'high') return { style: { backgroundColor: '#ffc107', color: '#212529' } };
    return { style: { backgroundColor: '#1e466e' } };
  };

  const filteredTasks = tasks.filter(task => {
    if (filter === 'active') return task.status !== 'completed';
    if (filter === 'overdue') return task.is_overdue && task.status !== 'completed';
    if (filter === 'today') {
      const today = new Date().toDateString();
      return new Date(task.deadline).toDateString() === today;
    }
    return true;
  });

  if (loading) return <div className="loading">Загрузка...</div>;

  return (
    <div className="app">
      <div className="sidebar">
        <div className="sidebar-header">
          <h2>Мои задачи</h2>
          <div className="filters">
            <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>Все</button>
            <button className={filter === 'active' ? 'active' : ''} onClick={() => setFilter('active')}>Активные</button>
            <button className={filter === 'today' ? 'active' : ''} onClick={() => setFilter('today')}>Сегодня</button>
            <button className={filter === 'overdue' ? 'active' : ''} onClick={() => setFilter('overdue')}>Просрочено</button>
          </div>
        </div>
        <div className="quick-add">
          <input type="text" placeholder="Новая задача..." value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && handleQuickAdd()} />
          <button onClick={handleQuickAdd}>+</button>
        </div>
        <div className="task-list">
          {filteredTasks.map(task => (
            <div key={task.id} className={`task-item ${task.is_overdue ? 'overdue' : ''} ${task.status === 'completed' ? 'completed' : ''}`} onClick={() => { setSelectedTask(task); setShowModal(true); }}>
              <div className="task-title"><span className={`priority-dot priority-${task.priority}`}></span>{task.title}</div>
              <div className="task-meta">
                <span>{new Date(task.deadline).toLocaleDateString('ru-RU')}</span>
                {task.status !== 'completed' && <button className="complete-btn" onClick={(e) => { e.stopPropagation(); handleComplete(task.id); }}>✓</button>}
              </div>
            </div>
          ))}
          {filteredTasks.length === 0 && <div className="empty-state">Нет задач</div>}
        </div>
      </div>
      <div className="calendar-container">
        <Calendar localizer={localizer} events={events} startAccessor="start" endAccessor="end" eventPropGetter={eventStyleGetter} onSelectEvent={(event) => { setSelectedTask(event.extendedProps); setShowModal(true); }} onEventDrop={({ event, start }) => handleDragDrop(event.id, start)} style={{ height: '100%' }} selectable draggable messages={{ next: 'Вперед', previous: 'Назад', today: 'Сегодня', month: 'Месяц', week: 'Неделя', day: 'День' }} />
      </div>
      {showModal && selectedTask && (
        <div className="modal" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>{selectedTask.title}</h3>
            <div className="modal-meta">
              <span className={`status status-${selectedTask.status}`}>{selectedTask.status_display}</span>
              <span className={`priority priority-${selectedTask.priority}`}>{selectedTask.priority_display}</span>
            </div>
            <p className="modal-description">{selectedTask.description || 'Нет описания'}</p>
            <p><strong>Срок:</strong> {new Date(selectedTask.deadline).toLocaleString('ru-RU')}</p>
            <p><strong>Исполнитель:</strong> {selectedTask.assigned_to?.full_name || selectedTask.assigned_to?.username}</p>
            <div className="modal-actions">
              {selectedTask.status !== 'completed' && <button className="btn-complete" onClick={() => { handleComplete(selectedTask.id); setShowModal(false); }}>Выполнено</button>}
              <button className="btn-close" onClick={() => setShowModal(false)}>Закрыть</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;