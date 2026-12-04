import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import { homePath, useAuth } from '../auth.jsx';
import { api, IS_DEMO } from '../lib.js';
import { DemoLogin } from '../demo/DemoUi.jsx';
import { Button, ErrorBox, Field, Loading, Logo, Modal } from '../components/ui.jsx';

/** Only allow in-app redirects. */
function safeNext(next) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}

export function Login() {
  const { user, ready, setSession } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(params.get('next'));
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (!ready) return <Loading />;
  if (user) return <Navigate to={next || '/'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await api('/auth/login', { method: 'POST', body: form });
      setSession(data);
      navigate(next || homePath(data.communities), { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Link to="/">
          <Logo />
        </Link>
        <div className="auth-head">
          <h1>다시 만나서 반가워요</h1>
          <p>이메일과 비밀번호로 로그인해 주세요.</p>
        </div>
        <form onSubmit={submit}>
          <ErrorBox error={error} />
          <Field label="이메일">
            <input
              className="input"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@example.com"
              required
              autoFocus
            />
          </Field>
          <Field label="비밀번호">
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </Field>
          <Button type="submit" block size="lg" loading={busy}>
            로그인
          </Button>
        </form>
        {IS_DEMO && <DemoLogin next={next} />}
        <p className="auth-foot">
          아직 계정이 없나요? <Link to={`/signup${next ? `?next=${encodeURIComponent(next)}` : ''}`}>회원가입</Link>
        </p>
      </div>
    </div>
  );
}

const TERMS = `1. 서비스는 교회 공동체의 명부, 출석, 주보, 큐티, 기도제목, 일정, 재정 관리를 돕기 위해 제공됩니다.
2. 이용자는 본인의 정보를 정확하게 입력해야 하며, 타인의 정보를 등록할 때에는 해당 공동체 운영 목적에 한해 사용해야 합니다.
3. 공동체 관리자는 구성원의 개인정보를 공동체 운영 외의 목적으로 사용하거나 외부에 공개해서는 안 됩니다.
4. 이용자는 언제든지 공동체에서 나가거나 계정 정보를 수정할 수 있습니다.`;
const PRIVACY = `수집 항목: 이름, 이메일, 비밀번호(암호화 저장), 휴대폰 번호(선택)
수집 목적: 회원 식별, 공동체 가입 및 명부 연결, 서비스 이용
보관 기간: 회원 탈퇴 시까지 (관계 법령에 따라 보관이 필요한 경우 해당 기간)
공동체 관리자는 구성원의 이름과 연락처를 공동체 운영 목적으로만 열람할 수 있습니다.`;

export function Signup() {
  const { user, ready, setSession } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(params.get('next'));
  const [form, setForm] = useState({ name: '', email: '', password: '', password2: '', phone: '' });
  const [agree, setAgree] = useState({ terms: false, privacy: false });
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (!ready) return <Loading />;
  if (user) return <Navigate to={next || '/'} replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const rules = [
    { ok: form.password.length >= 8, label: '8자 이상' },
    { ok: /[A-Za-z]/.test(form.password), label: '영문' },
    { ok: /\d/.test(form.password), label: '숫자' },
  ];
  const mismatch = form.password2 && form.password !== form.password2;
  const allAgree = agree.terms && agree.privacy;

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.password2) return setError(new Error('비밀번호가 서로 달라요.'));
    if (!allAgree) return setError(new Error('필수 약관에 동의해 주세요.'));
    setBusy(true);
    setError(null);
    try {
      const data = await api('/auth/signup', {
        method: 'POST',
        body: { name: form.name, email: form.email, password: form.password, phone: form.phone, agree: allAgree },
      });
      setSession(data);
      navigate(next || '/start', { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Link to="/">
          <Logo />
        </Link>
        <div className="auth-head">
          <h1>회원가입</h1>
          <p>가입 후 공동체를 만들거나 초대 코드로 참여할 수 있어요.</p>
        </div>
        <form onSubmit={submit}>
          <ErrorBox error={error} />
          <Field label="이름" required hint="공동체 명부에 표시되는 이름이에요.">
            <input className="input" value={form.name} onChange={set('name')} autoComplete="name" required maxLength={40} autoFocus />
          </Field>
          <Field label="이메일" required>
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={set('email')}
              autoComplete="email"
              placeholder="name@example.com"
              required
            />
          </Field>
          <Field label="비밀번호" required>
            <input
              className="input"
              type="password"
              value={form.password}
              onChange={set('password')}
              autoComplete="new-password"
              required
            />
          </Field>
          <div className="pw-rules">
            {rules.map((r) => (
              <span key={r.label} className={r.ok ? 'ok' : ''}>
                {r.ok ? '✓' : '·'} {r.label}
              </span>
            ))}
          </div>
          <Field label="비밀번호 확인" required error={mismatch ? '비밀번호가 서로 달라요.' : null}>
            <input
              className="input"
              type="password"
              value={form.password2}
              onChange={set('password2')}
              autoComplete="new-password"
              required
            />
          </Field>
          <Field label="휴대폰 번호" hint="선택 · 명부에 이미 등록된 경우 자동으로 연결하는 데 쓰여요.">
            <input
              className="input"
              type="tel"
              value={form.phone}
              onChange={set('phone')}
              autoComplete="tel"
              placeholder="010-0000-0000"
            />
          </Field>

          <div className="agree-box">
            <label className="check strong" style={{ color: 'var(--text)' }}>
              <input
                type="checkbox"
                checked={allAgree}
                onChange={(e) => setAgree({ terms: e.target.checked, privacy: e.target.checked })}
              />
              전체 동의
            </label>
            <div className="col gap-6 mt-8">
              <div className="row between">
                <label className="check">
                  <input type="checkbox" checked={agree.terms} onChange={(e) => setAgree({ ...agree, terms: e.target.checked })} />
                  (필수) 이용약관 동의
                </label>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDoc('terms')}>
                  보기
                </button>
              </div>
              <div className="row between">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={agree.privacy}
                    onChange={(e) => setAgree({ ...agree, privacy: e.target.checked })}
                  />
                  (필수) 개인정보 수집 · 이용 동의
                </label>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDoc('privacy')}>
                  보기
                </button>
              </div>
            </div>
          </div>

          <Button type="submit" block size="lg" loading={busy} icon={Check}>
            가입하기
          </Button>
        </form>
        <p className="auth-foot">
          이미 계정이 있나요? <Link to={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}>로그인</Link>
        </p>
      </div>
      {doc && (
        <Modal title={doc === 'terms' ? '이용약관' : '개인정보 수집 · 이용'} onClose={() => setDoc(null)}>
          <p className="pre small" style={{ color: 'var(--text-2)' }}>
            {doc === 'terms' ? TERMS : PRIVACY}
          </p>
        </Modal>
      )}
    </div>
  );
}
