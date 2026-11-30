// Leads tab of the DeWhitt Designs admin dashboard: everyone who sent the homepage
// "free homepage preview" form, with a pipeline status and private notes for each.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('authToken')}` } });

const PATH_LABELS = {
  'no-site': 'No website: homepage preview',
  'has-site': 'Has a site: redesign preview',
  'question': 'Question',
};
const CONTACT_LABELS = { text: 'Prefers text', call: 'Prefers a call', email: 'Prefers email' };

const STATUS_COLORS = {
  'New': '#FFD700',
  'Contacted': '#00bdff',
  'Preview sent': '#c4b5fd',
  'Call booked': '#7dd3fc',
  'Won': '#4ade80',
  'Lost': '#64748b',
};

const C = { card: 'rgba(255,255,255,0.04)', line: 'rgba(255,255,255,0.1)', muted: '#94a3b8', ink: '#e2e8f0' };

function ageOf(iso) {
  const hours = (Date.now() - new Date(iso).getTime()) / 36e5;
  if (hours < 1) return 'just now';
  if (hours < 24) return `${Math.floor(hours)}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

// Only ever link to http(s), whatever the visitor typed.
function websiteHref(raw) {
  if (!raw) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function sourceOf(lead) {
  const tagged = [lead.utmSource, lead.utmMedium, lead.utmCampaign].filter(Boolean).join(' / ');
  if (tagged) return tagged;
  if (lead.referrer) return `link from ${lead.referrer}`;
  return 'direct visit';
}

function LeadCard({ lead, statuses, onSaved }) {
  const [notes, setNotes] = useState(lead.notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const notesDirty = notes !== (lead.notes || '');
  const href = websiteHref(lead.website);
  const waiting = lead.status === 'New' && Date.now() - new Date(lead.createdAt).getTime() > 24 * 36e5;

  const save = async (patch) => {
    setSaving(true);
    setError('');
    try {
      const res = await axios.put(`${API_URL}/api/admin/leads/${lead.id}`, patch, auth());
      onSaved(res.data.lead);
    } catch (e) {
      setError(e.response?.data?.message || 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const link = { color: '#00bdff', textDecoration: 'none', wordBreak: 'break-all' };
  const color = STATUS_COLORS[lead.status] || C.muted;

  return (
    <article style={{ background: C.card, border: `1px solid ${C.line}`, borderLeft: `4px solid ${color}`, borderRadius: 12, padding: '16px 18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'white' }}>{lead.name}</h3>
          {lead.business && <div style={{ color: C.muted, fontSize: '0.9rem' }}>{lead.business}</div>}
        </div>
        <div style={{ textAlign: 'right', fontSize: '0.85rem', color: C.muted }}>
          <span title={new Date(lead.createdAt).toLocaleString()}>{ageOf(lead.createdAt)}</span>
          {waiting && <div style={{ color: '#fbbf24', fontWeight: 700 }}>waiting for a reply</div>}
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', margin: '12px 0', fontSize: '0.92rem' }}>
        <a style={link} href={`mailto:${lead.email}?subject=${encodeURIComponent(lead.path === 'question' ? 'Your question - DeWhitt Designs' : 'Your free homepage preview - DeWhitt Designs')}`}>{lead.email}</a>
        {lead.phone && (
          <a style={link} href={`${lead.preferredContact === 'text' ? 'sms' : 'tel'}:${lead.phone.replace(/[^\d+]/g, '')}`}>
            {lead.preferredContact === 'text' ? 'Text ' : 'Call '}{lead.phone}
          </a>
        )}
        {lead.website && (href
          ? <a style={link} href={href} target="_blank" rel="noopener noreferrer">{lead.website}</a>
          : <span style={{ color: C.ink }}>{lead.website}</span>)}
      </div>

      <dl style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '4px 14px', margin: '0 0 12px', fontSize: '0.88rem' }}>
        {[
          ['Wants', PATH_LABELS[lead.path] || lead.path],
          ['Reach by', CONTACT_LABELS[lead.preferredContact]],
          ['Trade', lead.trade],
          ['Works in', lead.serviceArea],
          ['Customers find them', lead.foundVia],
          ['Site problems', lead.problems],
        ].filter(([, v]) => v).map(([k, v]) => (
          <React.Fragment key={k}>
            <dt style={{ color: C.muted }}>{k}</dt><dd style={{ margin: 0, color: C.ink }}>{v}</dd>
          </React.Fragment>
        ))}
        <dt style={{ color: C.muted }}>Found us via</dt><dd style={{ margin: 0, color: C.ink }}>{sourceOf(lead)}</dd>
      </dl>

      {lead.message && (
        <p style={{ margin: '0 0 14px', padding: '10px 12px', background: 'rgba(0,0,0,0.25)', borderRadius: 8, color: C.ink, whiteSpace: 'pre-wrap', fontSize: '0.92rem' }}>{lead.message}</p>
      )}

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.8rem', color: C.muted }}>
          Stage
          <select value={lead.status} disabled={saving} onChange={(e) => save({ status: e.target.value })}
            style={{ background: '#0b1121', color: 'white', border: `1px solid ${color}`, borderRadius: 8, padding: '7px 10px', fontSize: '0.92rem' }}>
            {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.8rem', color: C.muted, flex: '1 1 240px' }}>
          Your notes (only you see these)
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={5000}
            style={{ background: 'rgba(0,0,0,0.3)', color: 'white', border: `1px solid ${C.line}`, borderRadius: 8, padding: '7px 10px', fontSize: '0.92rem', fontFamily: 'inherit', resize: 'vertical' }} />
        </label>
        {notesDirty && (
          <button type="button" disabled={saving} onClick={() => save({ notes })}
            style={{ alignSelf: 'flex-end', padding: '8px 16px', background: '#00bdff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700 }}>
            {saving ? 'Saving…' : 'Save notes'}
          </button>
        )}
      </div>
      {error && <p role="alert" style={{ color: '#fca5a5', margin: '8px 0 0', fontSize: '0.88rem' }}>{error}</p>}
    </article>
  );
}

export default function LeadsPanel({ onCountNew }) {
  const [leads, setLeads] = useState([]);
  const [statuses, setStatuses] = useState(Object.keys(STATUS_COLORS));
  const [filter, setFilter] = useState('open');
  const [state, setState] = useState('loading'); // loading | ready | error

  const load = useCallback(() => {
    axios.get(`${API_URL}/api/admin/leads`, auth())
      .then((res) => {
        setLeads(res.data.leads || []);
        if (res.data.statuses) setStatuses(res.data.statuses);
        setState('ready');
      })
      .catch((e) => { console.error('Leads load failed:', e); setState('error'); });
  }, []);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => {
    const c = {};
    leads.forEach((l) => { c[l.status] = (c[l.status] || 0) + 1; });
    return c;
  }, [leads]);

  useEffect(() => { onCountNew?.(counts.New || 0); }, [counts, onCountNew]);

  const shown = leads.filter((l) => (filter === 'open' ? !['Won', 'Lost'].includes(l.status) : filter === 'all' || l.status === filter));
  const replace = (updated) => setLeads((list) => list.map((l) => (l.id === updated.id ? updated : l)));

  const chip = (value, label, count) => (
    <button key={value} type="button" onClick={() => setFilter(value)} aria-pressed={filter === value}
      style={{ padding: '6px 12px', borderRadius: 50, cursor: 'pointer', fontSize: '0.85rem', border: `1px solid ${filter === value ? '#FFD700' : C.line}`, background: filter === value ? 'rgba(255,215,0,0.12)' : 'transparent', color: filter === value ? '#FFD700' : C.ink }}>
      {label}{count != null && <span style={{ marginLeft: 6, color: C.muted }}>{count}</span>}
    </button>
  );

  if (state === 'loading') return <p style={{ color: C.muted }}>Loading leads…</p>;
  if (state === 'error') {
    return (
      <p style={{ color: '#fca5a5' }}>
        Could not load leads. <button type="button" onClick={() => { setState('loading'); load(); }} style={{ background: 'none', border: 'none', color: '#00bdff', cursor: 'pointer', textDecoration: 'underline' }}>Try again</button>
      </p>
    );
  }

  const won = counts.Won || 0;
  const closed = won + (counts.Lost || 0);

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {chip('open', 'Open', leads.length - closed)}
        {statuses.map((s) => chip(s, s, counts[s] || 0))}
        {chip('all', 'All', leads.length)}
      </div>
      <p style={{ color: C.muted, fontSize: '0.88rem', margin: '0 0 16px' }}>
        {leads.length} lead{leads.length === 1 ? '' : 's'} total
        {closed > 0 && <> &middot; {won} won of {closed} closed ({Math.round((won / closed) * 100)}%)</>}
      </p>

      {shown.length === 0 ? (
        <p style={{ color: C.muted, padding: '30px 0', textAlign: 'center' }}>
          {leads.length === 0 ? 'No leads yet. They show up here as soon as someone sends the homepage form.' : 'No leads in this stage.'}
        </p>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {shown.map((lead) => <LeadCard key={lead.id} lead={lead} statuses={statuses} onSaved={replace} />)}
        </div>
      )}
    </div>
  );
}
