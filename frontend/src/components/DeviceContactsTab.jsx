import React, { useState, useMemo } from 'react';
import {
  AddressBook,
  MagnifyingGlass,
  Phone,
  Envelope,
  Buildings,
  Copy,
  Check,
  Trash,
  ArrowClockwise,
  Clock
} from '@phosphor-icons/react';
import { copyToClipboard } from '../services/api';

export function DeviceContactsTab({
  deviceId,
  deviceTitle,
  contacts = [],
  loading = false,
  onRefresh,
  onDelete,
  onDeleteAll
}) {
  const [search, setSearch] = useState('');
  const [onlyWithEmail, setOnlyWithEmail] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const filteredContacts = useMemo(() => {
    return (contacts || []).filter((c) => {
      if (onlyWithEmail && (!c.email || !c.email.trim())) {
        return false;
      }
      if (search.trim()) {
        const term = search.toLowerCase().trim();
        const matchesName = c.name && c.name.toLowerCase().includes(term);
        const matchesPhone = c.phoneNumber && c.phoneNumber.toLowerCase().includes(term);
        const matchesEmail = c.email && c.email.toLowerCase().includes(term);
        const matchesCompany = c.company && c.company.toLowerCase().includes(term);
        const matchesNotes = c.notes && c.notes.toLowerCase().includes(term);
        if (!matchesName && !matchesPhone && !matchesEmail && !matchesCompany && !matchesNotes) {
          return false;
        }
      }
      return true;
    });
  }, [contacts, search, onlyWithEmail]);

  const handleCopy = async (text, id) => {
    if (!text) return;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Filter & Search Bar */}
      <div
        className="glass-card"
        style={{
          padding: '12px 18px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px'
        }}
      >
        <div style={{ position: 'relative', flex: 1, maxWidth: '420px' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search contacts by name, phone, email, or company..."
            style={{ width: '100%', paddingLeft: '36px' }}
          />
          <MagnifyingGlass
            size={16}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)'
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setOnlyWithEmail((prev) => !prev)}
            className={`btn btn-sm ${onlyWithEmail ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '12px', padding: '5px 10px' }}
          >
            <Envelope size={14} weight="bold" />
            <span>Has Email</span>
          </button>

          {(search || onlyWithEmail) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setOnlyWithEmail(false);
              }}
              className="btn-ghost"
              style={{ fontSize: '11px', color: 'var(--danger)', cursor: 'pointer' }}
            >
              Clear Filter
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            className="btn btn-secondary btn-sm"
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <ArrowClockwise size={14} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>

          <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
            <b>{filteredContacts.length}</b> contacts
          </span>

          {onDeleteAll && contacts.length > 0 && (
            <button
              type="button"
              onClick={() => onDeleteAll({ count: contacts.length })}
              className="btn btn-danger btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
              title="Delete all contacts for this device"
            >
              <Trash size={14} weight="bold" />
              <span>Delete All</span>
            </button>
          )}
        </div>
      </div>

      {/* Contacts List or Empty State */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
          Loading contacts for {deviceTitle}...
        </div>
      ) : filteredContacts.length === 0 ? (
        <div className="empty-box" style={{ padding: '40px 24px' }}>
          <div className="empty-icon" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}>
            <AddressBook size={28} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '15px' }}>
              {search || onlyWithEmail ? 'No matching contacts found' : 'No contacts synced yet for this device'}
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '500px', marginTop: '6px', lineHeight: 1.5 }}>
              Your client app can send a single contact or an array of contacts for this device via the <code>/api/v1/contacts</code> API.
            </p>
          </div>

          <div
            style={{
              marginTop: '12px',
              padding: '12px 16px',
              background: 'var(--bg-subtle)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              fontFamily: 'var(--font-mono)',
              fontSize: '11.5px',
              maxWidth: '580px',
              width: '100%',
              textAlign: 'left',
              overflowX: 'auto',
              color: 'var(--text-secondary)'
            }}
          >
            <code>
{`curl -X POST http://localhost:5000/api/v1/contacts \\
  -H "X-API-Key: YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "deviceId": "${deviceId}",
    "contacts": [
      { "name": "Jane Doe", "phoneNumber": "+1-555-0142", "email": "jane@example.com" }
    ]
  }'`}
            </code>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '12px' }}>
          {filteredContacts.map((contact) => {
            const initial = (contact.name || contact.phoneNumber || '?').trim().charAt(0).toUpperCase();
            return (
              <div
                key={contact.id}
                className="glass-card"
                data-testid="contact-card"
                style={{
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  borderLeft: '4px solid #10b981'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <div
                      style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: '15px',
                        flexShrink: 0
                      }}
                    >
                      {initial}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: '14px',
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {contact.name}
                      </div>
                      {contact.company && (
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                          <Buildings size={12} />
                          <span>{contact.company}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                    {contact.phoneNumber && (
                      <button
                        type="button"
                        onClick={() => handleCopy(contact.phoneNumber, contact.id)}
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '4px 8px', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        title="Copy phone number"
                      >
                        {copiedId === contact.id ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                        <span>{copiedId === contact.id ? 'Copied' : 'Copy'}</span>
                      </button>
                    )}
                    {onDelete && (
                      <button
                        type="button"
                        onClick={() => onDelete(contact)}
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '4px 6px', color: 'var(--danger)' }}
                        title="Delete contact"
                      >
                        <Trash size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                  {contact.phoneNumber && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontFamily: 'var(--font-mono)' }}>
                      <Phone size={13} color="#10b981" weight="bold" />
                      <span>{contact.phoneNumber}</span>
                    </div>
                  )}
                  {contact.email && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', wordBreak: 'break-all' }}>
                      <Envelope size={13} color="var(--accent)" weight="bold" />
                      <span>{contact.email}</span>
                    </div>
                  )}
                  {contact.notes && (
                    <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', background: 'var(--bg-subtle)', padding: '6px 8px', borderRadius: '4px' }}>
                      {contact.notes}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--text-dim)', paddingTop: '6px', borderTop: '1px solid var(--border-subtle)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={12} />
                    {new Date(contact.updatedAt || contact.createdAt).toLocaleString()}
                  </span>
                  {contact.apiKey?.name && (
                    <span>via {contact.apiKey.name}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
