import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, KeyRound, LogOut, Plus } from 'lucide-react';
import { homePath, useAuth } from '../auth.jsx';
import { api } from '../lib.js';
import { Avatar, Badge, Button, ErrorBox, Field, Logo, Modal, PageHeader, toast } from '../components/ui.jsx';

export default function Me() {
  const { user, communities, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [pwOpen, setPwOpen] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api('/auth/me', { method: 'PATCH', body: form });
      setUser(r.user);
      toast('저장했어요');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh' }}>
      <div className="landing-nav">
        <Link to={homePath(communities)}>
          <Logo />
        </Link>
      </div>
      <div className="page">
        <PageHeader title="내 정보" back={homePath(communities)} />
        <div className="card">
          <div className="row gap-12 mb-16">
            <Avatar name={user.name} size={52} />
            <div>
              <p className="strong" style={{ fontSize: 18 }}>
                {user.name}
              </p>
              <p className="muted">{user.email}</p>
            </div>
          </div>
          <form onSubmit={save}>
            <ErrorBox error={error} />
            <div className="grid-2">
              <Field label="이름">
                <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </Field>
              <Field label="휴대폰 번호">
                <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </Field>
            </div>
            <div className="row gap-8">
              <Button type="submit" loading={busy}>
                저장
              </Button>
              <Button type="button" variant="secondary" icon={KeyRound} onClick={() => setPwOpen(true)}>
                비밀번호 변경
              </Button>
            </div>
          </form>
        </div>

        <div className="section-title">
          <h2>내 공동체</h2>
          <Link to="/start">
            <Plus size={14} style={{ verticalAlign: -2 }} /> 만들기 · 참여
          </Link>
        </div>
        <div className="list">
          {communities.map((c) => (
            <Link key={c.id} to={`/c/${c.id}`} className="list-item">
              <div className="grow">
                <div className="list-title">{c.name}</div>
                <div className="list-sub">{c.church_name || c.kind}</div>
              </div>
              <Badge tone={c.role === 'admin' ? 'blue' : 'gray'}>{c.role === 'admin' ? '관리자' : '구성원'}</Badge>
              <ChevronRight size={18} color="var(--text-3)" />
            </Link>
          ))}
          {!communities.length && <div className="list-item muted">아직 참여한 공동체가 없어요.</div>}
        </div>

        <Button
          variant="ghost"
          className="mt-24"
          icon={LogOut}
          onClick={async () => {
            await logout();
            navigate('/', { replace: true });
          }}
        >
          로그아웃
        </Button>
      </div>
      {pwOpen && <PasswordModal onClose={() => setPwOpen(false)} />}
    </div>
  );
}

function PasswordModal({ onClose }) {
  const [form, setForm] = useState({ current: '', next: '', next2: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (form.next !== form.next2) return setError(new Error('새 비밀번호가 서로 달라요.'));
    setBusy(true);
    setError(null);
    try {
      await api('/auth/password', { method: 'POST', body: form });
      toast('비밀번호를 변경했어요');
      onClose();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  return (
    <Modal title="비밀번호 변경" onClose={onClose}>
      <form onSubmit={submit}>
        <ErrorBox error={error} />
        <Field label="현재 비밀번호">
          <input className="input" type="password" autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} required />
        </Field>
        <Field label="새 비밀번호" hint="영문과 숫자를 포함해 8자 이상">
          <input className="input" type="password" autoComplete="new-password" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} required />
        </Field>
        <Field label="새 비밀번호 확인">
          <input className="input" type="password" autoComplete="new-password" value={form.next2} onChange={(e) => setForm({ ...form, next2: e.target.value })} required />
        </Field>
        <Button type="submit" block loading={busy}>
          변경하기
        </Button>
      </form>
    </Modal>
  );
}
