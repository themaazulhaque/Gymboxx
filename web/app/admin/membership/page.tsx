'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, membership } from '@/lib/adminApi';
import type { MembershipSettings, MembershipTier } from '@/lib/types';
import { Button, Card, ConfirmButton, EmptyState, Field, Notice, Spinner, TextArea, TextInput } from '@/components/admin/kit';

type TierDraft = MembershipTier & { _key: string };

let localKey = 0;
const newKey = () => {
  localKey += 1;
  return `membership-${localKey}-${Math.random().toString(36).slice(2, 9)}`;
};

const emptyTier = (): TierDraft => ({
  _key: newKey(),
  name: '',
  validity: '',
  price: '',
  benefits: [''],
  note: ''
});

const EMPTY_SETTINGS: MembershipSettings = { whatsapp: '', phone: '', whatsappMessage: '' };

const toDraft = (tier: MembershipTier): TierDraft => ({
  _key: newKey(),
  name: tier.name || '',
  validity: tier.validity || '',
  price: tier.price || '',
  benefits: Array.isArray(tier.benefits) && tier.benefits.length ? tier.benefits : [''],
  note: tier.note || ''
});

const cleanTiers = (tiers: TierDraft[]): MembershipTier[] =>
  tiers.map(tier => ({
    name: tier.name.trim(),
    validity: tier.validity.trim(),
    price: tier.price.trim(),
    benefits: tier.benefits.map(benefit => benefit.trim()).filter(Boolean),
    note: tier.note.trim()
  }));

export default function AdminMembershipPage() {
  const [tiers, setTiers] = useState<TierDraft[]>([]);
  const [settings, setSettings] = useState<MembershipSettings>(EMPTY_SETTINGS);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setState('loading');
    setError('');
    setNotice('');
    try {
      const res = await membership.list();
      setTiers((res.items || []).map(toDraft));
      setSettings({
        whatsapp: res.settings?.whatsapp ?? '',
        phone: res.settings?.phone ?? '',
        whatsappMessage: res.settings?.whatsappMessage ?? ''
      });
      setState('ready');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The membership cards could not be loaded.');
      setState('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cleanedPreview = useMemo(() => cleanTiers(tiers), [tiers]);

  const clearError = (key: string) => setFieldErrors(current => ({ ...current, [key]: '' }));

  const updateTier = (key: string, patch: Partial<MembershipTier>) => {
    setTiers(current => current.map(tier => (tier._key === key ? { ...tier, ...patch } : tier)));
  };

  const updateBenefit = (key: string, index: number, value: string) => {
    setTiers(current =>
      current.map(tier => {
        if (tier._key !== key) return tier;
        return { ...tier, benefits: tier.benefits.map((benefit, i) => (i === index ? value : benefit)) };
      })
    );
  };

  const addBenefit = (key: string) => {
    setTiers(current => current.map(tier => (tier._key === key ? { ...tier, benefits: [...tier.benefits, ''] } : tier)));
  };

  const removeBenefit = (key: string, index: number) => {
    setTiers(current =>
      current.map(tier => {
        if (tier._key !== key) return tier;
        const next = tier.benefits.filter((_, i) => i !== index);
        return { ...tier, benefits: next.length ? next : [''] };
      })
    );
  };

  const addTier = () => {
    if (tiers.length >= 12) return;
    setTiers(current => [...current, emptyTier()]);
    setNotice('');
  };

  const removeTier = (key: string) => {
    setTiers(current => current.filter(tier => tier._key !== key));
    setNotice('');
  };

  const moveTier = (key: string, direction: -1 | 1) => {
    setTiers(current => {
      const from = current.findIndex(tier => tier._key === key);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= current.length) return current;
      const next = [...current];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  };

  const fieldName = (index: number, field: keyof MembershipTier, benefitIndex?: number) => {
    const suffix = benefitIndex === undefined ? field : `${field}.${benefitIndex}`;
    return [`body.tiers.${index}.${suffix}`, `tiers.${index}.${suffix}`];
  };

  const errorFor = (index: number, field: keyof MembershipTier, benefitIndex?: number) => {
    for (const key of fieldName(index, field, benefitIndex)) {
      if (fieldErrors[key]) return fieldErrors[key];
    }
    return '';
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;

    const payload = cleanTiers(tiers);
    const cleanSettings: MembershipSettings = {
      whatsapp: settings.whatsapp.trim(),
      phone: settings.phone.trim(),
      whatsappMessage: settings.whatsappMessage.trim()
    };
    const nextErrors: Record<string, string> = {};
    payload.forEach((tier, index) => {
      if (!tier.name) nextErrors[`body.tiers.${index}.name`] = 'Name is required.';
    });
    const digits = cleanSettings.whatsapp.replace(/\D/g, '');
    if (digits && (digits.length < 8 || digits.length > 15)) {
      nextErrors['body.settings.whatsapp'] = 'Include the country code — 8 to 15 digits.';
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setError('Some membership details need fixing.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await membership.save(payload, cleanSettings);
      setTiers((res.items || payload).map(toDraft));
      setSettings({
        whatsapp: res.settings?.whatsapp ?? cleanSettings.whatsapp,
        phone: res.settings?.phone ?? cleanSettings.phone,
        whatsappMessage: res.settings?.whatsappMessage ?? cleanSettings.whatsappMessage
      });
      setNotice('Membership cards and contact settings saved. The public site picks them up on the next request.');
      setFieldErrors({});
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fields || {});
        setError(err.message);
      } else {
        setError('The membership cards could not be saved.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack">
      <header className="page-head">
        <p className="page-head__eyebrow">Membership</p>
        <h1 className="page-head__title">Membership cards</h1>
        <p className="page-head__lede">
          Edit the pass cards shown in the membership quote window and on the public memberships page. Order here is order
          on the site. Leave blank fields blank rather than inventing pricing or terms; the WhatsApp button only appears
          once a number is configured.
        </p>
      </header>

      {notice ? <Notice kind="ok">{notice}</Notice> : null}
      {error ? <Notice kind="error">{error}</Notice> : null}

      {state === 'loading' ? <Spinner label="Loading membership cards…" /> : null}

      {state === 'error' ? (
        <Card>
          <EmptyState title="Membership cards could not be loaded" body={error} />
          <Button onClick={load}>Try again</Button>
        </Card>
      ) : null}

      {state === 'ready' ? (
        <form className="form-a" onSubmit={save} noValidate>
          <Card>
            <header className="panel__head">
              <h2>Contact &amp; WhatsApp</h2>
              <p>
                The public membership page uses these details. Leave the number blank to hide the WhatsApp button; include
                the country code so the link can open a chat.
              </p>
            </header>

            <div className="form-a__grid">
              <Field
                label="WhatsApp number"
                htmlFor="membership-whatsapp"
                hint="Country code first — spaces, dashes and a leading + are fine."
                error={fieldErrors['body.settings.whatsapp']}
              >
                <TextInput
                  id="membership-whatsapp"
                  value={settings.whatsapp}
                  placeholder="+91 98…"
                  invalid={Boolean(fieldErrors['body.settings.whatsapp'])}
                  onChange={value => {
                    setSettings(current => ({ ...current, whatsapp: value }));
                    clearError('body.settings.whatsapp');
                  }}
                />
              </Field>

              <Field label="Phone number" htmlFor="membership-phone" hint="Optional. Shown as a call link when present.">
                <TextInput
                  id="membership-phone"
                  value={settings.phone}
                  placeholder="+91 11 …"
                  onChange={value => setSettings(current => ({ ...current, phone: value }))}
                />
              </Field>

              <Field
                label="Prefilled WhatsApp message"
                htmlFor="membership-whatsapp-message"
                hint="Opens in the chat box. The pass name is appended when a visitor picks one."
                wide
              >
                <TextArea
                  id="membership-whatsapp-message"
                  rows={3}
                  value={settings.whatsappMessage}
                  placeholder="Hi GYMBOXX Reloaded, I’d like details about membership."
                  onChange={value => setSettings(current => ({ ...current, whatsappMessage: value }))}
                />
              </Field>
            </div>
          </Card>

          <Card>
            <header className="panel__head">
              <h2>Membership passes</h2>
              <p>{cleanedPreview.length} {cleanedPreview.length === 1 ? 'card' : 'cards'} · maximum 12</p>
            </header>

            {!tiers.length ? (
              <EmptyState title="No membership cards" body="Add a card, or leave this empty to show the plain enquiry link." />
            ) : (
              <div className="tiers-a">
                {tiers.map((tier, index) => {
                  const id = `membership-${tier._key}`;
                  return (
                    <article className="tiers-a__card" key={tier._key}>
                      <header className="tiers-a__head">
                        <span>Pass {String(index + 1).padStart(2, '0')}</span>
                        <span className="filters__actions">
                          <Button
                            variant="quiet"
                            size="sm"
                            disabled={index === 0}
                            onClick={() => moveTier(tier._key, -1)}
                            title="Move card up"
                          >
                            Up
                          </Button>
                          <Button
                            variant="quiet"
                            size="sm"
                            disabled={index === tiers.length - 1}
                            onClick={() => moveTier(tier._key, 1)}
                            title="Move card down"
                          >
                            Down
                          </Button>
                        </span>
                      </header>

                      <div className="tiers-a__row">
                        <Field label="Name" htmlFor={`${id}-name`} error={errorFor(index, 'name')}>
                          <TextInput
                            id={`${id}-name`}
                            value={tier.name}
                            placeholder="Monthly"
                            required
                            invalid={Boolean(errorFor(index, 'name'))}
                            describedBy={errorFor(index, 'name') ? `${id}-name-error` : undefined}
                            onChange={value => {
                              updateTier(tier._key, { name: value });
                              clearError(`body.tiers.${index}.name`);
                            }}
                          />
                        </Field>
                        <Field label="Validity" htmlFor={`${id}-validity`} error={errorFor(index, 'validity')}>
                          <TextInput
                            id={`${id}-validity`}
                            value={tier.validity}
                            placeholder="30 days"
                            invalid={Boolean(errorFor(index, 'validity'))}
                            describedBy={errorFor(index, 'validity') ? `${id}-validity-error` : undefined}
                            onChange={value => updateTier(tier._key, { validity: value })}
                          />
                        </Field>
                        <Field label="Price" htmlFor={`${id}-price`} error={errorFor(index, 'price')}>
                          <TextInput
                            id={`${id}-price`}
                            value={tier.price}
                            placeholder="On request"
                            invalid={Boolean(errorFor(index, 'price'))}
                            describedBy={errorFor(index, 'price') ? `${id}-price-error` : undefined}
                            onChange={value => updateTier(tier._key, { price: value })}
                          />
                        </Field>
                      </div>

                      <div className="field-a field-a--wide">
                        <span className="field-a__label">Benefits</span>
                        <div className="pairs">
                          {tier.benefits.map((benefit, benefitIndex) => {
                            const benefitError = errorFor(index, 'benefits', benefitIndex);
                            return (
                              <div className="benefit-a__row" key={`${tier._key}-benefit-${benefitIndex}`}>
                                <input
                                  className="input-a"
                                  type="text"
                                  value={benefit}
                                  placeholder="Benefit shown on the card"
                                  aria-label={`Benefit ${benefitIndex + 1} for ${tier.name || `card ${index + 1}`}`}
                                  aria-invalid={Boolean(benefitError) || undefined}
                                  onChange={event => updateBenefit(tier._key, benefitIndex, event.target.value)}
                                />
                                <button
                                  type="button"
                                  className="pairs__remove"
                                  aria-label={`Remove benefit ${benefitIndex + 1}`}
                                  onClick={() => removeBenefit(tier._key, benefitIndex)}
                                >
                                  ×
                                </button>
                                {benefitError ? <p className="field-a__error">{benefitError}</p> : null}
                              </div>
                            );
                          })}
                        </div>
                        <button type="button" className="pairs__add" onClick={() => addBenefit(tier._key)}>
                          + Add a benefit
                        </button>
                        {errorFor(index, 'benefits') ? <p className="field-a__error">{errorFor(index, 'benefits')}</p> : null}
                      </div>

                      <Field label="Note (optional)" htmlFor={`${id}-note`} error={errorFor(index, 'note')} wide>
                        <TextArea
                          id={`${id}-note`}
                          rows={3}
                          value={tier.note}
                          placeholder="Terms, inclusions or a fine print note"
                          invalid={Boolean(errorFor(index, 'note'))}
                          describedBy={errorFor(index, 'note') ? `${id}-note-error` : undefined}
                          onChange={value => updateTier(tier._key, { note: value })}
                        />
                      </Field>

                      <div className="tiers-a__actions">
                        <ConfirmButton message={`Remove membership card “${tier.name || `Pass ${index + 1}`}”?`} onConfirm={() => removeTier(tier._key)}>
                          Remove card
                        </ConfirmButton>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </Card>

          <div className="modal-a__foot membership-actions">
            <Button onClick={addTier} disabled={tiers.length >= 12}>
              Add membership card
            </Button>
            <Button variant="ghost" onClick={load} disabled={saving}>
              Reload / discard changes
            </Button>
            <Button type="submit" loading={saving}>
              Save membership cards
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
