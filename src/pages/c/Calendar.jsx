import { useState } from 'react';
import { Cake, ChevronLeft, ChevronRight, Clock, MapPin, Plus } from 'lucide-react';
import { useCommunity } from '../../components/CommunityLayout.jsx';
import { addDays, api, fmtDate, parseDate, today, toDateStr, useApi } from '../../lib.js';
import { Badge, Button, ErrorBox, Field, IconButton, Modal, PageHeader, confirmDialog, toast } from '../../components/ui.jsx';

const WD = ['일', '월', '화', '수', '목', '금', '토'];
const COLORS = ['#2b6cee', '#12a37f', '#e8890c', '#7c5cf0', '#e5484d', '#1798b5'];

export default function Calendar() {
  const { base, me } = useCommunity();
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [selected, setSelected] = useState(today());
  const [editing, setEditing] = useState(null);

  const first = parseDate(`${month}-01`);
  const gridStart = addDays(`${month}-01`, -first.getDay());
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const { data, error, reload } = useApi(`${base}/events?from=${days[0]}&to=${days[41]}`);

  const eventsOn = (d) => (data?.events || []).filter((e) => e.start_date <= d && e.end_date >= d);
  const birthdaysOn = (d) => (data?.birthdays || []).filter((b) => b.date === d);

  const shift = (n) => {
    const d = new Date(first);
    d.setMonth(d.getMonth() + n);
    setMonth(toDateStr(d).slice(0, 7));
  };

  const selEvents = eventsOn(selected);
  const selBirthdays = birthdaysOn(selected);

  return (
    <div className="page page-wide" style={{ maxWidth: 960 }}>
      <PageHeader
        title="일정"
        sub="공동체 행사와 구성원 생일을 한눈에."
        actions={
          me.isAdmin && (
            <Button size="sm" icon={Plus} onClick={() => setEditing({ start_date: selected, end_date: selected })}>
              일정 추가
            </Button>
          )
        }
      />
      <ErrorBox error={error} onRetry={reload} />
      <div className="cal-head">
        <h2>
          {first.getFullYear()}년 {first.getMonth() + 1}월
        </h2>
        <div className="row gap-4">
          <IconButton icon={ChevronLeft} label="이전 달" onClick={() => shift(-1)} />
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setMonth(today().slice(0, 7));
              setSelected(today());
            }}
          >
            오늘
          </Button>
          <IconButton icon={ChevronRight} label="다음 달" onClick={() => shift(1)} />
        </div>
      </div>
      <div className="cal-grid">
        {WD.map((w) => (
          <div key={w} className="cal-wd">
            {w}
          </div>
        ))}
        {days.map((d) => {
          const dow = parseDate(d).getDay();
          const evs = eventsOn(d);
          const bds = birthdaysOn(d);
          return (
            <button
              key={d}
              className={`cal-day ${d.slice(0, 7) !== month ? 'other' : ''} ${d === today() ? 'today' : ''} ${d === selected ? 'sel' : ''} ${dow === 0 ? 'sun' : dow === 6 ? 'sat' : ''}`}
              onClick={() => setSelected(d)}
              aria-label={`${fmtDate(d)} 일정 ${evs.length + bds.length}개`}
            >
              <span className="dn">{parseDate(d).getDate()}</span>
              {evs.slice(0, 2).map((e) => (
                <span key={e.id} className="cal-ev" style={{ background: e.color || 'var(--primary)' }}>
                  {e.title}
                </span>
              ))}
              {bds.slice(0, 1).map((b) => (
                <span key={b.id} className="cal-ev bd">
                  🎂 {b.name}
                </span>
              ))}
              {evs.length + bds.length > Math.min(evs.length, 2) + Math.min(bds.length, 1) && (
                <span className="muted" style={{ fontSize: 10 }}>
                  +{evs.length + bds.length - Math.min(evs.length, 2) - Math.min(bds.length, 1)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="section-title">
        <h2>{fmtDate(selected)}</h2>
      </div>
      <div className="list">
        {selBirthdays.map((b) => (
          <div key={`b${b.id}`} className="list-item">
            <Cake size={18} color="#c2255c" />
            <div className="grow list-title">{b.name}님 생일</div>
          </div>
        ))}
        {selEvents.map((e) => (
          <button key={e.id} className="list-item" onClick={() => me.isAdmin && setEditing(e)} style={{ cursor: me.isAdmin ? 'pointer' : 'default' }}>
            <span className="dot" style={{ background: e.color || 'var(--primary)', width: 10, height: 10 }} />
            <div className="grow">
              <div className="list-title">
                {e.title} {e.leaders_only ? <Badge tone="purple">리더만</Badge> : null}
              </div>
              <div className="list-sub row gap-8 wrap">
                {e.end_date !== e.start_date && (
                  <span>
                    {fmtDate(e.start_date, { weekday: false })} ~ {fmtDate(e.end_date, { weekday: false })}
                  </span>
                )}
                {e.time && (
                  <span>
                    <Clock size={12} style={{ verticalAlign: -1 }} /> {e.time}
                  </span>
                )}
                {e.location && (
                  <span>
                    <MapPin size={12} style={{ verticalAlign: -1 }} /> {e.location}
                  </span>
                )}
              </div>
              {e.memo && <p className="small mt-4 pre" style={{ color: 'var(--text-2)' }}>{e.memo}</p>}
            </div>
          </button>
        ))}
        {!selEvents.length && !selBirthdays.length && <div className="list-item muted">일정이 없어요.</div>}
      </div>

      {editing && <EventModal event={editing} onClose={() => setEditing(null)} onSaved={reload} />}
    </div>
  );
}

function EventModal({ event, onClose, onSaved }) {
  const { base } = useCommunity();
  const [form, setForm] = useState({
    title: event.title || '',
    start_date: event.start_date,
    end_date: event.end_date || event.start_date,
    time: event.time || '',
    location: event.location || '',
    memo: event.memo || '',
    leaders_only: !!event.leaders_only,
    color: event.color || COLORS[0],
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (event.id) await api(`${base}/events/${event.id}`, { method: 'PATCH', body: form });
      else await api(`${base}/events`, { method: 'POST', body: form });
      toast('저장했어요');
      onSaved();
      onClose();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!(await confirmDialog('일정을 삭제할까요?', { danger: true, okText: '삭제' }))) return;
    await api(`${base}/events/${event.id}`, { method: 'DELETE' });
    onSaved();
    onClose();
  };

  return (
    <Modal title={event.id ? '일정 수정' : '일정 추가'} onClose={onClose}>
      <form onSubmit={submit}>
        <ErrorBox error={error} />
        <Field label="일정 이름" required>
          <input className="input" value={form.title} onChange={set('title')} placeholder="예) 여름 수련회" required autoFocus />
        </Field>
        <div className="grid-2">
          <Field label="시작일" required>
            <input className="input" type="date" value={form.start_date} onChange={set('start_date')} required />
          </Field>
          <Field label="종료일">
            <input className="input" type="date" value={form.end_date} min={form.start_date} onChange={set('end_date')} />
          </Field>
        </div>
        <div className="grid-2">
          <Field label="시간">
            <input className="input" value={form.time} onChange={set('time')} placeholder="예) 오후 2시" />
          </Field>
          <Field label="장소">
            <input className="input" value={form.location} onChange={set('location')} placeholder="예) 본당 3층" />
          </Field>
        </div>
        <Field label="메모">
          <textarea className="textarea" rows={3} value={form.memo} onChange={set('memo')} />
        </Field>
        <Field label="색상">
          <div className="color-dots">
            {COLORS.map((c) => (
              <span
                key={c}
                role="button"
                tabIndex={0}
                aria-label={`색상 ${c}`}
                className={`color-dot ${form.color === c ? 'active' : ''}`}
                style={{ background: c }}
                onClick={() => setForm({ ...form, color: c })}
                onKeyDown={(e) => e.key === 'Enter' && setForm({ ...form, color: c })}
              />
            ))}
          </div>
        </Field>
        <label className="check mb-16">
          <input type="checkbox" checked={form.leaders_only} onChange={(e) => setForm({ ...form, leaders_only: e.target.checked })} />
          관리자와 리더에게만 보이기
        </label>
        <div className="row gap-8">
          {event.id && (
            <Button type="button" variant="danger-ghost" onClick={remove}>
              삭제
            </Button>
          )}
          <Button type="submit" block loading={busy}>
            저장
          </Button>
        </div>
      </form>
    </Modal>
  );
}
