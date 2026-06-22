import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import useStore from '../store/useStore';

const Login = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const setUser = useStore(state => state.setUser);
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        setError(''); setLoading(true);
        try {
            const { data } = await api.post('/auth/login', { username, password });
            localStorage.setItem('pos_token', data.token);
            setUser(data.user);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.error || 'Invalid credentials. Please try again.');
        } finally { setLoading(false); }
    };

    return (
        <div className="login-page">
            <div className="login-card">
                <div className="login-logo">
                    <div className="login-logo-icon">
                        <span style={{ fontSize: 28 }}>🍽</span>
                    </div>
                    <h1>Restro POS</h1>
                    <p>Sign in to your account</p>
                </div>
                {error && <div className="alert alert-error">{error}</div>}
                <form onSubmit={handleLogin}>
                    <div className="form-group">
                        <label>Email / Username</label>
                        <input className="form-control" type="text" value={username} onChange={e => setUsername(e.target.value)} placeholder="admin@spicegarden.com" required autoFocus />
                    </div>
                    <div className="form-group">
                        <label>Password</label>
                        <input className="form-control" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required />
                    </div>
                    <button type="submit" className="btn btn-primary w-full" style={{ marginTop: 8, justifyContent: 'center', padding: '11px' }} disabled={loading}>
                        {loading ? 'Signing in…' : 'Sign In'}
                    </button>
                </form>
                <div style={{ marginTop: 20, padding: '12px', background: '#f8f9fa', borderRadius: 8, fontSize: 12, color: '#495057' }}>
                    <strong>Demo Credentials</strong><br/>
                    superadmin@restropos.com / Super@123<br/>
                    admin@spicegarden.com / Admin@123<br/>
                    staff@spicegarden.com / Staff@123
                </div>
            </div>
        </div>
    );
};

export default Login;
