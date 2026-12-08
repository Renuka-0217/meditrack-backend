import { useState, useRef, useEffect } from 'react';
import api from '../api/axios';

const PUBLIC_KNOWLEDGE_BASE = [
  {
    keywords: ['what is', 'about', 'meditrack', 'platform', 'overview', 'work', 'how'],
    answer:
      'MediTrack is a consent-first Electronic Health Record (EHR) and clinical workflow platform connecting Patients, Doctors, and Hospital Admins.\n\n• Patients own their longitudinal timeline, book OPD appointments, compare reports, and grant or revoke chart access.\n• Doctors manage authorized patient charts, log diagnoses/prescriptions, and use audited Break-Glass Emergency access when needed.\n• Admins verify physician licenses and audit system security logs.',
  },
  {
    keywords: ['patient', 'book', 'appointment', 'timeline', 'pdf', 'record'],
    answer:
      'In the Patient Portal, you can:\n• Book OPD consultations with verified specialists\n• View your chronological Health Timeline and export records as PDF\n• Compare two clinical visits side-by-side\n• Approve or revoke doctor access to your medical chart anytime\n• Use the AI Health Assistant to summarize your visits and prescriptions.',
  },
  {
    keywords: ['doctor', 'physician', 'chart', 'break-glass', 'emergency', 'prescription'],
    answer:
      'In the Physician Workspace, verified doctors can:\n• Accept patient consultation requests and view authorized charts\n• Log clinical diagnoses, symptoms, and prescriptions directly to a patient’s vault\n• Use Break-Glass Emergency override in critical care (automatically logged for Admin audit).',
  },
  {
    keywords: ['consent', 'privacy', 'security', 'safe', 'data', 'access'],
    answer:
      'MediTrack uses strict Role-Based Access Control (RBAC) and patient-controlled consent. Doctors cannot view your clinical history unless you explicitly grant access—or invoke an audited Break-Glass Emergency override.',
  },
  {
    keywords: ['register', 'signup', 'sign up', 'login', 'account', 'admin', 'approve'],
    answer:
      'Click "Create Free Account" or "Sign In" on the top navigation bar to create a Patient or Doctor account. New accounts are reviewed and approved by the Hospital Admin before clinical workspace access is activated.',
  },
];

function getPublicGuideReply(question) {
  const q = question.toLowerCase();
  let bestMatch = null;
  let bestScore = 0;

  for (const item of PUBLIC_KNOWLEDGE_BASE) {
    const score = item.keywords.reduce(
      (acc, kw) => (q.includes(kw) ? acc + 1 : acc),
      0
    );
    if (score > bestScore) {
      bestScore = score;
      bestMatch = item.answer;
    }
  }

  return (
    bestMatch ||
    'I am the MediTrack Website Guide! You can ask me about:\n• How MediTrack works for Patients, Doctors, and Admins\n• Booking appointments & exporting PDF medical records\n• Patient chart consent & Break-Glass Emergency access\n• How to register and get your account approved.'
  );
}

export default function AiHealthAssistant({
  mode = 'patient', // 'patient' | 'public'
  records = [],
  patientProfile = null,
}) {
  const isPublic = mode === 'public';

  const initialGreeting = isPublic
    ? 'Welcome to MediTrack! Ask me anything about how our platform works—patient timelines, doctor consultations, chart consent, or account registration.'
    : 'Hi! I am your MediTrack AI Health Assistant. Ask me to summarize your medical history, explain a prescription, or help prepare for your next doctor visit.';

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', text: initialGreeting },
  ]);

  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, isOpen]);

  const buildRecordContext = () => {
    const parts = [];
    if (patientProfile) {
      if (patientProfile.patientCode) parts.push(`Patient ID: ${patientProfile.patientCode}`);
      if (patientProfile.bloodGroup) parts.push(`Blood Group: ${patientProfile.bloodGroup}`);
      if (patientProfile.allergies) parts.push(`Allergies: ${patientProfile.allergies}`);
      if (patientProfile.chronicConditions) {
        parts.push(`Chronic Conditions: ${patientProfile.chronicConditions}`);
      }
    }

    if (Array.isArray(records) && records.length > 0) {
      const formatted = records.slice(0, 8).map((r) => {
        const date = (r.visitDate || r.createdAt || '').toString().slice(0, 10) || 'Recent';
        const docName = r.doctor?.user?.fullName || r.doctorName || '';
        return `- [${date}] Diagnosis: ${r.diagnosis || 'N/A'} | Symptoms: ${
          r.symptoms || 'N/A'
        } | Prescription: ${r.prescription || 'N/A'}${docName ? ` | Doctor: ${docName}` : ''}`;
      });
      parts.push(`Total Medical Records: ${records.length}\nVisit History:\n` + formatted.join('\n'));
    }

    return parts.join('\n');
  };

  const buildLocalClinicalFallback = (question) => {
    const q = question.toLowerCase();
    if (!Array.isArray(records) || records.length === 0) {
      return 'You do not have any clinical records in your timeline yet. Once a physician logs a visit note or prescription, ask me again for a full summary.';
    }

    if (q.includes('prescription') || q.includes('medicine') || q.includes('medication')) {
      const meds = records
        .map((r) => `• ${r.diagnosis || 'Visit'}: ${r.prescription || 'No prescription noted'}`)
        .join('\n');
      return `Here are the prescriptions recorded in your chart (${records.length} visit${
        records.length > 1 ? 's' : ''
      }):\n\n${meds}\n\nFollow the dosage timing written by your physician and reach out if you notice any side effects.`;
    }

    if (q.includes('question') || q.includes('next visit')) {
      const latest = records[0];
      return `Based on your latest visit (${latest?.diagnosis || 'Recent consultation'}), consider asking your doctor:\n1. Should I continue or adjust "${
        latest?.prescription || 'my current treatment'
      }"?\n2. What warning signs mean I should book an earlier follow-up?\n3. Are any follow-up lab tests needed at my next appointment?`;
    }

    const summary = records
      .slice(0, 5)
      .map((r) => {
        const d = (r.visitDate || r.createdAt || '').toString().slice(0, 10) || 'Recent';
        return `• [${d}] ${r.diagnosis || 'Consultation'} — Rx: ${r.prescription || 'None'}`;
      })
      .join('\n');
    return `Here is a summary of your ${records.length} recorded visit${
      records.length > 1 ? 's' : ''
    }:\n\n${summary}`;
  };

  const sendPrompt = async (promptText) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    if (isPublic) {
      const guideReply = getPublicGuideReply(trimmed);
      setTimeout(() => {
        setMessages((prev) => [...prev, { role: 'assistant', text: guideReply }]);
        setLoading(false);
      }, 220);
      return;
    }

    try {
      const res = await api.post('/ai/chat', {
        message: trimmed,
        context: buildRecordContext(),
      });
      const reply = res.data?.reply;
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            reply && !reply.includes("don't have any medical records")
              ? reply
              : buildLocalClinicalFallback(trimmed),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: buildLocalClinicalFallback(trimmed),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Voice input is not supported in this browser. Please type your question below.',
        },
      ]);
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        sendPrompt(transcript);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const quickPrompts = isPublic
    ? [
        'How does MediTrack work?',
        'How does patient consent work?',
        'How do I register an account?',
      ]
    : [
        'Summarize my medical history',
        'Explain my prescriptions',
        'Questions for my next visit',
      ];

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#070B14] text-white border border-cyan-400/40 shadow-xl shadow-cyan-950/40 hover:border-teal-300 transition cursor-pointer"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-teal-400 animate-pulse" />
          <span className="text-xs font-bold tracking-wide text-cyan-200">
            {isPublic ? 'Ask MediTrack Guide' : 'AI Health Assistant'}
          </span>
        </button>
      ) : (
        <div className="w-[340px] sm:w-[390px] rounded-2xl bg-[#070B14] border border-white/15 text-slate-100 shadow-2xl overflow-hidden flex flex-col">
          {/* Header */}
          <div className="px-4 py-3.5 bg-[#0D1322] border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-teal-400" />
              <div>
                <h3 className="text-xs font-bold text-white">
                  {isPublic ? 'MediTrack Website Guide' : 'MediTrack AI Assistant'}
                </h3>
                <p className="font-mono text-[10px] text-cyan-300">
                  {isPublic
                    ? 'Platform Help & Visitor Q&A'
                    : `Clinical Guidance · ${records.length} Record${
                        records.length === 1 ? '' : 's'
                      } Synced`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setMessages([{ role: 'assistant', text: initialGreeting }])
                }
                className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-white/[0.06] text-slate-400 hover:text-white cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/[0.06] text-slate-300 hover:text-rose-200 cursor-pointer"
              >
                Minimize
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="p-4 h-72 overflow-y-auto space-y-3 text-xs">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-cyan-500/25 to-teal-500/25 border border-cyan-400/35 text-white'
                      : 'bg-[#0D1322] border border-white/10 text-slate-200'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-[11px] font-mono text-teal-300">
                {isPublic ? 'Finding answer...' : 'Analyzing clinical context...'}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompt Pills */}
          <div className="px-3 pb-2 flex flex-wrap gap-1.5">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                type="button"
                disabled={loading}
                onClick={() => sendPrompt(qp)}
                className="px-2.5 py-1 rounded-lg text-[10px] font-medium bg-violet-500/15 text-violet-200 border border-violet-400/30 hover:bg-violet-500/25 transition cursor-pointer disabled:opacity-50"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(input);
            }}
            className="p-3 border-t border-white/10 bg-[#0D1322] flex gap-2"
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              title="Voice input"
              className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                listening
                  ? 'bg-rose-500/25 border-rose-400 text-rose-200 animate-pulse'
                  : 'bg-[#070B14] border-white/15 text-cyan-300 hover:border-cyan-400'
              }`}
            >
              {listening ? 'Stop' : 'Mic'}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isPublic
                  ? 'Ask anything about MediTrack...'
                  : 'Ask about your records or health...'
              }
              className="flex-1 px-3 py-2 rounded-xl bg-[#070B14] border border-white/15 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 hover:brightness-110 transition cursor-pointer disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}