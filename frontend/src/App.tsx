import { useEffect, useState } from 'react';
import { Route, Routes, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import {
  deleteItem,
  devLogin as devLoginRequest,
  fetchDashboard,
  fetchInventory,
  fetchUsers,
  saveItem,
  updateUser
} from './api';
import { DashboardSummary, InventoryItem, Role, User } from './types';

function Header() {
  const { user, setToken, hasRole } = useAuth();
  const navigate = useNavigate();

  return (
    <header>
      <div>
        <h2>Community Kitchen Inventory</h2>
        <p>Track, plan, and restock ingredients in one place.</p>
      </div>
      <div style={{ textAlign: 'right' }}>
        {user ? (
          <>
            <div>
              <strong>{user.name || user.email}</strong>
            </div>
            <div className="tag">{user.role}</div>
            <div style={{ marginTop: 8 }}>
              {hasRole('staff', 'admin') && (
                <button className="button secondary" onClick={() => navigate('/inventory')}>
                  Inventory
                </button>
              )}{' '}
              {hasRole('admin') && (
                <button className="button secondary" onClick={() => navigate('/users')}>
                  Users
                </button>
              )}{' '}
              <button className="button" onClick={() => setToken(null)}>
                Sign out
              </button>
            </div>
          </>
        ) : (
          <div>
            <a className="button" href="/auth/google">
              Sign in with Google
            </a>
          </div>
        )}
      </div>
    </header>
  );
}

function Dashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  useEffect(() => {
    fetchDashboard().then(setSummary).catch(() => setSummary(null));
  }, []);

  if (!summary) {
    return <div className="card">Loading dashboard...</div>;
  }

  return (
    <div className="grid">
      <div className="card">
        <h3>Total Items</h3>
        <p style={{ fontSize: 32, margin: 0 }}>{summary.totalItems}</p>
      </div>
      <div className="card">
        <h3>Low Stock</h3>
        {summary.lowStock.length === 0 ? (
          <p>All items are above minimum levels.</p>
        ) : (
          summary.lowStock.map((item) => (
            <div key={item.id}>
              <strong>{item.name}</strong> ({item.quantity} {item.unit})
            </div>
          ))
        )}
      </div>
      <div className="card">
        <h3>Categories</h3>
        {Object.entries(summary.categories).map(([name, count]) => (
          <div key={name}>
            {name}: <strong>{count}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function Inventory() {
  const { token, hasRole } = useAuth();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [draft, setDraft] = useState<Partial<InventoryItem>>({});
  const [loading, setLoading] = useState(false);
  const canEdit = !!token && hasRole('staff', 'admin');

  useEffect(() => {
    fetchInventory().then(setItems);
  }, []);

  const submit = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const saved = await saveItem(token, draft);
      setItems((prev) => {
        const existing = prev.find((item) => item.id === saved.id);
        if (existing) {
          return prev.map((item) => (item.id === saved.id ? saved : item));
        }
        return [...prev, saved];
      });
      setDraft({});
    } finally {
      setLoading(false);
    }
  };

  const remove = async (id: string) => {
    if (!token) return;
    await deleteItem(token, id);
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3>Inventory</h3>
        {canEdit && (
          <button className="button" onClick={submit} disabled={loading}>
            {draft.id ? 'Update Item' : 'Add Item'}
          </button>
        )}
      </div>
      {canEdit && (
        <div className="grid">
          <div>
            <label>Name</label>
            <input value={draft.name || ''} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </div>
          <div>
            <label>Quantity</label>
            <input
              type="number"
              value={draft.quantity ?? ''}
              onChange={(e) => setDraft({ ...draft, quantity: Number(e.target.value) })}
            />
          </div>
          <div>
            <label>Unit</label>
            <input value={draft.unit || ''} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} />
          </div>
          <div>
            <label>Minimum Quantity</label>
            <input
              type="number"
              value={draft.minQuantity ?? ''}
              onChange={(e) => setDraft({ ...draft, minQuantity: Number(e.target.value) })}
            />
          </div>
          <div>
            <label>Category</label>
            <input
              value={draft.category || ''}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            />
          </div>
          <div>
            <label>Notes</label>
            <textarea
              value={draft.notes || ''}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            />
          </div>
        </div>
      )}
      <table className="table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Quantity</th>
            <th>Category</th>
            <th>Updated</th>
            {canEdit && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>{item.name}</td>
              <td>
                {item.quantity} {item.unit}{' '}
                {item.minQuantity != null && item.quantity <= item.minQuantity && <span className="chips">Low</span>}
              </td>
              <td>{item.category}</td>
              <td>{item.updatedAt ? new Date(item.updatedAt).toLocaleString() : '—'}</td>
              {canEdit && (
                <td>
                  <button className="button secondary" onClick={() => setDraft(item)}>
                    Edit
                  </button>{' '}
                  {hasRole('admin') && (
                    <button className="button" onClick={() => remove(item.id)}>
                      Delete
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function UserManagement() {
  const { token, hasRole } = useAuth();
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    if (!token || !hasRole('admin')) return;
    fetchUsers(token).then(setUsers);
  }, [token, hasRole]);

  const updateRole = async (user: User, role: Role) => {
    if (!token) return;
    const updated = await updateUser(token, { ...user, role });
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
  };

  if (!token || !hasRole('admin')) {
    return <div className="card">Admin access required.</div>;
  }

  return (
    <div className="card">
      <h3>User Management</h3>
      <table className="table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>{user.name || '—'}</td>
              <td>{user.email}</td>
              <td>
                <select value={user.role} onChange={(e) => updateRole(user, e.target.value as Role)}>
                  <option value="viewer">Viewer</option>
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DevLogin() {
  const { setToken, loading, user } = useAuth();
  const [email, setEmail] = useState('chef@example.com');

  if (loading || user) return null;

  const login = async () => {
    const { token } = await devLoginRequest(email);
    setToken(token);
  };

  return (
    <div className="card" style={{ marginTop: 12 }}>
      <h4>Developer login</h4>
      <p>Google SSO is required in production. For local testing, use a sandbox email.</p>
      <input value={email} onChange={(e) => setEmail(e.target.value)} />
      <button className="button" onClick={login}>
        Sign in as demo user
      </button>
    </div>
  );
}

function TokenCatcher() {
  const [params] = useSearchParams();
  const { setToken } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const token = params.get('token');
    if (token) {
      setToken(token);
      navigate('/', { replace: true });
    }
  }, [params, setToken, navigate]);

  return null;
}

function Layout() {
  return (
    <div className="container">
      <Header />
      <TokenCatcher />
      <Routes>
        <Route
          path="/"
          element={
            <>
              <Dashboard />
              <DevLogin />
            </>
          }
        />
        <Route path="/inventory" element={<Inventory />} />
        <Route path="/users" element={<UserManagement />} />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Layout />
    </AuthProvider>
  );
}
