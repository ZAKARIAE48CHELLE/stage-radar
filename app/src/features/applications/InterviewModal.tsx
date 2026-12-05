import React, { useEffect, useState } from 'react';
import type { ApplicationItem } from '../../types/api';
import { interviewCountdown, toDatetimeLocal } from '../../lib/format';
import { Modal } from '../../components/ui/Modal';
import { supabase } from '../../lib/supabase';
import { useQueryClient } from '@tanstack/react-query';
import { Calendar } from 'lucide-react';

interface InterviewModalProps {
  app: ApplicationItem | null;
  apps?: ApplicationItem[];
  initialDate?: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export function InterviewModal({
  app,
  apps = [],
  initialDate,
  isOpen,
  onClose,
}: InterviewModalProps) {
  const queryClient = useQueryClient();
  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);
  const [interviewAt, setInterviewAt] = useState<string>('');
  const [interviewType, setInterviewType] = useState<'visio' | 'presentiel' | 'telephone'>('visio');
  const [interviewNotes, setInterviewNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;

    if (app) {
      setSelectedAppId(app.app_id);
      setInterviewAt(app.interview_at ? toDatetimeLocal(app.interview_at) : (initialDate ? `${initialDate}T10:00` : ''));
      setInterviewType(app.interview_type || 'visio');
      setInterviewNotes(app.interview_notes || '');
    } else if (apps.length > 0) {
      // Pick first app in 'entretien' status, or fallback to first app
      const preferred = apps.find((a) => a.status === 'entretien') || apps[0];
      setSelectedAppId(preferred.app_id);
      setInterviewAt(preferred.interview_at ? toDatetimeLocal(preferred.interview_at) : (initialDate ? `${initialDate}T10:00` : ''));
      setInterviewType(preferred.interview_type || 'visio');
      setInterviewNotes(preferred.interview_notes || '');
    }
  }, [app, apps, initialDate, isOpen]);

  const targetApp = app || apps.find((a) => a.app_id === selectedAppId) || apps[0] || null;

  if (!isOpen) return null;

  const countdown = interviewCountdown(interviewAt ? new Date(interviewAt).toISOString() : null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!targetApp) return;
    setIsSubmitting(true);

    try {
      const patch: Record<string, unknown> = {
        interview_at: interviewAt ? new Date(interviewAt).toISOString() : null,
        interview_type: interviewType,
        interview_notes: interviewNotes,
        updated_at: new Date().toISOString(),
      };

      if (interviewAt && ['a_postuler', 'envoyee', 'relance'].includes(targetApp.status)) {
        patch.status = 'entretien';
      }

      const { data, error } = await supabase
        .from('applications')
        .update(patch)
        .eq('id', targetApp.app_id)
        .select()
        .single();

      if (error) throw error;

      queryClient.setQueryData<ApplicationItem[]>(['applications'], (old = []) =>
        old.map((item) => (item.app_id === targetApp.app_id ? { ...item, ...data } : item))
      );
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      onClose();
    } catch (err: unknown) {
      alert((err as Error).message || 'Erreur lors de la sauvegarde');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleClearInterview() {
    if (!targetApp) return;
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase
        .from('applications')
        .update({
          interview_at: null,
          interview_notes: '',
          updated_at: new Date().toISOString(),
        })
        .eq('id', targetApp.app_id)
        .select()
        .single();

      if (error) throw error;

      queryClient.setQueryData<ApplicationItem[]>(['applications'], (old = []) =>
        old.map((item) => (item.app_id === targetApp.app_id ? { ...item, ...data } : item))
      );
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      onClose();
    } catch (err: unknown) {
      alert((err as Error).message || 'Erreur');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-amber-700" />
          <span>Planifier un entretien</span>
        </div>
      }
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSave} className="space-y-4 text-xs">
        {/* Application context or selector */}
        {app ? (
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="font-medium text-slate-800 text-sm truncate">{app.title}</div>
            <div className="text-slate-500 font-medium mt-0.5">
              {app.company} • {app.city || 'Maroc'}
            </div>
          </div>
        ) : apps.length > 0 ? (
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Candidature concernée
            </label>
            <select
              value={targetApp?.app_id || ''}
              onChange={(e) => {
                const id = Number(e.target.value);
                setSelectedAppId(id);
                const found = apps.find((a) => a.app_id === id);
                if (found) {
                  setInterviewAt(found.interview_at ? toDatetimeLocal(found.interview_at) : (initialDate ? `${initialDate}T10:00` : ''));
                  setInterviewType(found.interview_type || 'visio');
                  setInterviewNotes(found.interview_notes || '');
                }
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {apps.map((a) => (
                <option key={a.app_id} value={a.app_id}>
                  {a.company} — {a.title} ({a.status})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 text-xs">
            Aucune candidature enregistrée pour le moment. Ajoutez d'abord une candidature depuis la liste des offres ou via "Ajouter externe".
          </div>
        )}

        {/* Live Countdown badge */}
        {countdown && (
          <div className="flex items-center justify-between p-3 bg-amber-50 rounded-xl border border-amber-200">
            <span className="font-semibold text-amber-900">Compte à rebours :</span>
            <span className={`px-3 py-0.5 rounded-full text-xs font-medium ${countdown.cls}`}>
              {countdown.label}
            </span>
          </div>
        )}

        {/* Date and time */}
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Date et heure de l'entretien</label>
          <input
            type="datetime-local"
            value={interviewAt}
            onChange={(e) => setInterviewAt(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        {/* Format */}
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Format de l'échange</label>
          <select
            value={interviewType}
            onChange={(e) => setInterviewType(e.target.value as 'visio' | 'presentiel' | 'telephone')}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="visio">Visioconférence (Google Meet, Teams, Zoom...)</option>
            <option value="presentiel">Présentiel (Dans les locaux de l'entreprise)</option>
            <option value="telephone">Entretien téléphonique</option>
          </select>
        </div>

        {/* Notes / Link */}
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Lien de visio ou instructions RH</label>
          <textarea
            rows={3}
            value={interviewNotes}
            onChange={(e) => setInterviewNotes(e.target.value)}
            placeholder="Lien de connexion, adresse, nom de la personne à contacter..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
          {targetApp?.interview_at ? (
            <button
              type="button"
              onClick={handleClearInterview}
              disabled={isSubmitting}
              className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold transition"
            >
              Supprimer l'entretien
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold transition"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !targetApp}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition shadow-sm disabled:opacity-50"
            >
              {isSubmitting ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
