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
  mode = 'patient',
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
    <div className="fixed bottom-5 right-5 z-40 font-sans">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2.5 px-4 py-3 rounded-[10px] bg-[#0F2342] hover:bg-[#0A182E] text-white border border-white/15 shadow-md transition cursor-pointer"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-[#B91C3C]" />
          <span className="text-xs font-semibold tracking-wide text-white">
            {isPublic ? 'Ask MediTrack Guide' : 'AI Health Assistant'}
          </span>
        </button>
      ) : (
        <div className="w-[340px] sm:w-[380px] max-h-[540px] rounded-[12px] bg-[#FFFFFF] border border-[#E5E7EB] shadow-xl flex flex-col overflow-hidden">
          <div className="bg-[#0F2342] text-white px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2 w-2 rounded-full bg-[#B91C3C] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {isPublic ? 'MediTrack Guide' : 'AI Health Assistant'}
                </p>
                <p className="text-[10px] text-[#CBD5E1] truncate">
                  {isPublic ? 'Platform & Consent Help' : 'Chart & Prescription Summary'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-2 py-1 rounded-[6px] text-xs bg-[#193259] hover:bg-[#B91C3C] text-white transition cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#FBF6F0]">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`rounded-[10px] px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'bg-[#B91C3C] text-white ml-6'
                    : 'bg-[#FFFFFF] text-[#1E293B] border border-[#E5E7EB] mr-6'
                }`}
              >
                {msg.text}
              </div>
            ))}

            {loading && (
              <div className="bg-[#FFFFFF] text-[#64748B] border border-[#E5E7EB] rounded-[10px] px-3.5 py-2.5 text-xs mr-6">
                Thinking...
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="px-3 py-2 bg-[#FFFFFF] border-t border-[#E5E7EB] flex flex-wrap gap-1.5">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendPrompt(prompt)}
                className="px-2.5 py-1 rounded-[6px] text-[11px] font-medium bg-[#EEF2F6] text-[#0F2342] hover:bg-[#B91C3C] hover:text-white transition cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(input);
            }}
            className="p-3 bg-[#FFFFFF] border-t border-[#E5E7EB] flex items-center gap-2"
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              title={listening ? 'Stop listening' : 'Voice input'}
              className={`px-2.5 py-2 rounded-[8px] text-xs font-medium border transition cursor-pointer ${
                listening
                  ? 'bg-[#B91C3C] text-white border-[#B91C3C]'
                  : 'bg-[#FBF6F0] text-[#0F2342] border-[#E5E7EB] hover:bg-[#EEF2F6]'
              }`}
            >
              {listening ? '●' : '🎤'}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question..."
              className="flex-1 px-3 py-2 rounded-[8px] text-xs bg-[#FBF6F0] text-[#1E293B] placeholder-[#64748B] border border-[#E5E7EB] focus:outline-none focus:border-[#0F2342]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-3.5 py-2 rounded-[8px] text-xs font-medium bg-[#B91C3C] hover:bg-[#991B36] text-white disabled:opacity-50 transition cursor-pointer"
            >
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
