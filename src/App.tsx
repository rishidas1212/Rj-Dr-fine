import React, { useState, useEffect, useRef } from 'react';
import { Bot, User, Loader2, Send, Stethoscope, HeartPulse, Search, Download, TableProperties, Plus, AlertCircle, Bookmark, Check, History, Trash2, Clock } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { askAgent } from './services/geminiService';
import { motion, AnimatePresence } from 'motion/react';

type Message = {
  id: string;
  role: 'user' | 'model';
  content: string;
};

type SavedSearch = {
  id: string;
  timestamp: number;
  title: string;
  location: string;
  specialty: string;
  expertise: string;
  messages: Message[];
};

const CsvDownloaderBlock = ({ csvData }: { csvData: string }) => {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = () => {
    setIsDownloading(true);
    // Simulate delay for user feedback
    setTimeout(() => {
      const blob = new Blob([csvData], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.setAttribute('hidden', '');
      a.setAttribute('href', url);
      a.setAttribute('download', 'assam_doctors_list.csv');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setIsDownloading(false);
    }, 800);
  };

  return (
    <div className="mt-4 p-4 bg-emerald-50 rounded-xl border border-emerald-200 shadow-sm my-4">
      <div className="flex items-center justify-between mb-3 border-b border-emerald-200/50 pb-3">
        <div className="flex items-center gap-2">
          <div className="bg-emerald-100 p-1.5 rounded-lg text-emerald-700">
            <TableProperties size={18} />
          </div>
          <span className="text-emerald-800 font-semibold text-sm">Google Sheets Ready List</span>
        </div>
        <button 
          disabled={isDownloading}
          onClick={handleDownload} 
          className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-colors flex items-center gap-2 shadow-sm ${
            isDownloading 
              ? 'bg-emerald-200 text-emerald-800 cursor-wait' 
              : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
          }`}
        >
          {isDownloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
          <span>{isDownloading ? 'Preparing...' : 'Download .CSV'}</span>
        </button>
      </div>
      <div className="text-xs text-emerald-800/80 bg-emerald-100/50 p-3 rounded-lg font-mono overflow-auto max-h-40 whitespace-pre ring-1 ring-inset ring-emerald-200/50">
        {csvData}
      </div>
    </div>
  );
};

const specialties = [
  'Any Specialty',
  'General Physician',
  'Cardiologist',
  'Dermatologist',
  'Pediatrician',
  'Orthopedic',
  'Dentist',
  'Gynecologist',
  'Neurologist'
];

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [specialty, setSpecialty] = useState('Any Specialty');
  const [location, setLocation] = useState('Guwahati, Assam');
  const [expertise, setExpertise] = useState('');
  const [hasStarted, setHasStarted] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'start' | 'reset' | null>(null);
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>(() => {
    try {
      const saved = localStorage.getItem('doctor_searches_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isSavedRecently, setIsSavedRecently] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleStartClick = () => {
    setConfirmAction('start');
  };

  const confirmStart = () => {
    setConfirmAction(null);
    setHasStarted(true);
    const specText = specialty === 'Any Specialty' ? 'a doctor' : `a ${specialty}`;
    const expertiseText = expertise.trim() ? ` They must have specific knowledge and expertise in: "${expertise.trim()}".` : '';
    
    const initialPrompt = `I am looking for ${specText} in ${location || 'Assam'}.${expertiseText} I want someone whose Google Maps reviews are very good, authentic, and CURRENT, but importantly, they MUST NOT have their own website listed. Can you search Google Maps for this, ensure the data is up-to-date, verify the authenticity of reviews, and summarize the key information for me? It is ABSOLUTELY CRITICAL that you ONLY return doctors who have a publicly available contact number on their Google Maps listing.
    
CRITICAL INSTRUCTION: You MUST output the compiled list of doctors in a structured CSV code block (tagged with \`\`\`csv) at the end of your response. Use columns: "Name", "Specialty", "Clinic Location", "Rating", "Contact Number". This creates the ready-to-use Google Sheets list. Please make sure to include their exact clinic location and contact number in the summary as well.`;
    handleSend(initialPrompt);
  };

  const confirmReset = () => {
    setConfirmAction(null);
    setHasStarted(false);
    setMessages([]);
    setInput('');
  };

  const saveToHistory = () => {
    if (messages.length === 0) return;
    const newSearch: SavedSearch = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      title: `${expertise ? expertise : specialty} in ${location || 'Assam'}`,
      location,
      specialty,
      expertise,
      messages: [...messages]
    };
    const updated = [newSearch, ...savedSearches];
    setSavedSearches(updated);
    localStorage.setItem('doctor_searches_history', JSON.stringify(updated));
    
    setIsSavedRecently(true);
    setTimeout(() => setIsSavedRecently(false), 2000);
  };

  const loadSearch = (search: SavedSearch) => {
    setLocation(search.location);
    setSpecialty(search.specialty);
    setExpertise(search.expertise);
    setMessages(search.messages);
    setHasStarted(true);
  };

  const deleteSearch = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = savedSearches.filter(s => s.id !== id);
    setSavedSearches(updated);
    localStorage.setItem('doctor_searches_history', JSON.stringify(updated));
  };

  const handleSend = async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMessage: Message = { id: Date.now().toString(), role: 'user', content: text };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
        const historyData = messages.map(m => ({ role: m.role, content: m.content }));
        const responseText = await askAgent(text, historyData);
        
        const botMessage: Message = { 
            id: (Date.now() + 1).toString(), 
            role: 'model', 
            content: responseText || 'No response received.' 
        };
        setMessages((prev) => [...prev, botMessage]);
    } catch (error) {
        console.error(error);
        const errorMessage: Message = { 
            id: (Date.now() + 1).toString(), 
            role: 'model', 
            content: '*An error occurred while communicating with the agent. Please try again later.*' 
        };
        setMessages((prev) => [...prev, errorMessage]);
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-[#1a1a1a] font-sans flex flex-col">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10 px-4 sm:px-6 lg:px-8 shadow-sm">
        <div className="max-w-4xl mx-auto h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-blue-500 text-white p-2 rounded-xl shadow-sm">
              <HeartPulse size={24} />
            </div>
            <div>
              <h1 className="font-semibold text-lg tracking-tight">Assam Dr. Finder</h1>
              <p className="hidden sm:block text-xs text-gray-500">AI Agent for Top-rated Local Doctors (No Website Filter)</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {hasStarted && messages.length > 0 && (
              <button 
                onClick={saveToHistory}
                disabled={isSavedRecently}
                className={`flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors border shadow-sm cursor-pointer ${
                  isSavedRecently 
                    ? 'bg-green-50 text-green-700 border-green-200/50' 
                    : 'bg-white text-gray-700 hover:bg-gray-50 border-gray-200'
                }`}
              >
                {isSavedRecently ? <Check size={16} /> : <Bookmark size={16} />}
                <span className="hidden sm:inline">{isSavedRecently ? 'Saved' : 'Save'}</span>
              </button>
            )}
            {hasStarted && (
              <button 
                onClick={() => setConfirmAction('reset')}
                className="flex items-center gap-1.5 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors border border-blue-200/50 shadow-sm cursor-pointer"
              >
                <Plus size={16} />
                <span className="hidden sm:inline">New Search</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 flex flex-col pt-6">
        {!hasStarted ? (
          <div className="flex-1 flex flex-col items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 max-w-md w-full text-center"
            >
              <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-6">
                <Search size={32} />
              </div>
              <h2 className="text-2xl font-semibold mb-2">Find a Doctor</h2>
              <p className="text-gray-500 text-sm mb-8">
                I will search for highly-rated, currently active doctors across Assam who do not have their own websites.
              </p>
              
              <div className="text-left mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Location (City/Area in Assam)
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Guwahati, Dibrugarh, All Assam"
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                />
              </div>

              <div className="text-left mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Specialty
                </label>
                <select
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all cursor-pointer mb-4"
                >
                  {specialties.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>

                <label className="block text-sm font-medium text-gray-700 mb-2 mt-4">
                  Specific Knowledge & Expertise (Optional)
                </label>
                <input
                  type="text"
                  value={expertise}
                  onChange={(e) => setExpertise(e.target.value)}
                  placeholder="e.g. Diabetes, Knee Replacement, ADHD..."
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all mb-6"
                />

                <div className="bg-blue-50/50 rounded-xl p-4 border border-blue-100">
                  <h3 className="text-xs font-semibold text-blue-800 uppercase tracking-wider mb-3">Strict Filters Applied</h3>
                  <ul className="space-y-2">
                    <li className="flex items-start gap-2 text-sm text-blue-900">
                      <div className="mt-0.5 bg-blue-100 text-blue-600 rounded-full p-0.5">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                      </div>
                      Must have a verified phone number
                    </li>
                    <li className="flex items-start gap-2 text-sm text-blue-900">
                      <div className="mt-0.5 bg-blue-100 text-blue-600 rounded-full p-0.5">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                      </div>
                      Strictly NO personal/clinic websites
                    </li>
                    <li className="flex items-start gap-2 text-sm text-blue-900">
                      <div className="mt-0.5 bg-blue-100 text-blue-600 rounded-full p-0.5">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                      </div>
                      Authentic, high-quality reviews only
                    </li>
                    <li className="flex items-start gap-2 text-sm text-blue-900">
                      <div className="mt-0.5 bg-green-100 text-green-600 rounded-full p-0.5">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                      </div>
                      Generates ready-to-use Google Sheets CSV
                    </li>
                  </ul>
                </div>
              </div>

              <button
                onClick={handleStartClick}
                className="w-full bg-blue-600 text-white font-medium py-3 px-6 rounded-xl hover:bg-blue-700 transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Start Search</span>
                <Send size={18} />
              </button>
            </motion.div>

            {savedSearches.length > 0 && (
              <div className="max-w-md w-full mt-10">
                <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2 uppercase tracking-wide">
                  <History size={16} className="text-gray-500" />
                  Saved History
                </h3>
                <div className="flex flex-col gap-3">
                  {savedSearches.map(search => (
                    <div 
                      key={search.id} 
                      onClick={() => loadSearch(search)}
                      className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200 flex justify-between items-center group cursor-pointer hover:border-blue-400 hover:shadow-md transition-all text-left"
                    >
                      <div className="overflow-hidden">
                        <h4 className="font-semibold text-gray-900 truncate pr-4">{search.title}</h4>
                        <div className="flex items-center gap-4 mt-1 text-xs text-gray-500">
                          <span className="flex items-center gap-1">
                            <Clock size={12} />
                            {new Date(search.timestamp).toLocaleDateString()}
                          </span>
                          <span className="px-2 py-0.5 bg-gray-100 rounded-full truncate">
                            {search.messages.length} messages
                          </span>
                        </div>
                      </div>
                      <button 
                        onClick={(e) => deleteSearch(search.id, e)} 
                        className="text-gray-400 hover:text-red-500 hover:bg-red-50 p-2 rounded-lg transition-colors flex-shrink-0"
                        title="Delete from history"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col gap-6">
            <AnimatePresence initial={false}>
              {messages.map((message) => (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className={`flex gap-4 ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <div className="flex-shrink-0 mt-1">
                    {message.role === 'user' ? (
                      <div className="w-8 h-8 bg-gray-200 text-gray-700 rounded-full flex items-center justify-center shadow-sm border border-gray-300">
                        <User size={16} />
                      </div>
                    ) : (
                      <div className="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center shadow-md">
                        <Stethoscope size={16} />
                      </div>
                    )}
                  </div>
                  
                  <div 
                      className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-5 py-4 shadow-sm ${
                          message.role === 'user' 
                          ? 'bg-blue-600 text-white rounded-tr-sm' 
                          : 'bg-white text-gray-800 rounded-tl-sm border border-gray-100'
                      }`}
                  >
                    {message.role === 'user' ? (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
                    ) : (
                      <div className="markdown-body prose prose-sm sm:prose-base prose-blue max-w-none prose-headings:text-gray-900 prose-p:text-gray-700 prose-strong:text-gray-900">
                        <ReactMarkdown 
                          remarkPlugins={[remarkGfm]}
                          components={{
                            code({node, className, children, ...props}: any) {
                              const match = /language-(\w+)/.exec(className || '');
                              const isCsv = match && match[1] === 'csv';
                              if (isCsv) {
                                const csvData = String(children).replace(/\n$/, '');
                                return <CsvDownloaderBlock csvData={csvData} />;
                              }
                              return <code className={className} {...props}>{children}</code>;
                            }
                          }}
                        >
                          {message.content}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
              
              {isLoading && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex gap-4"
                >
                  <div className="flex-shrink-0 mt-1">
                    <div className="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center shadow-md">
                      <Bot size={16} />
                    </div>
                  </div>
                  <div className="bg-white px-5 py-4 rounded-2xl rounded-tl-sm border border-gray-100 shadow-sm flex flex-col gap-2 min-w-[200px]">
                    <div className="flex items-center gap-2 text-blue-600 font-medium text-sm">
                      <Loader2 size={16} className="animate-spin" />
                      <span>Agent is searching...</span>
                    </div>
                    <p className="text-xs text-gray-500 animate-pulse">Querying Google Maps for local doctor listings and contacts...</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <div ref={bottomRef} className="h-4" />
          </div>
        )}
      </main>

      {hasStarted && (
        <footer className="bg-white border-t border-gray-200 p-4 pb-safe sticky bottom-0 z-10 w-full shadow-[0_-4px_20px_rgba(0,0,0,0.02)]">
          <div className="max-w-4xl mx-auto">
            <form 
              onSubmit={(e) => { e.preventDefault(); handleSend(input); }} 
              className="relative flex items-end gap-2 bg-[#f5f5f5] p-2 rounded-2xl border border-gray-200 transition-colors focus-within:border-blue-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-50"
            >
              <textarea
                className="flex-1 max-h-32 min-h-[44px] bg-transparent border-none focus:ring-0 resize-none p-3 text-sm text-gray-800 placeholder-gray-400"
                placeholder="Ask a follow-up question (e.g., 'Do any of them offer orthopedic services?')"
                rows={1}
                value={input}
                onChange={(e) => {
                    setInput(e.target.value);
                    e.target.style.height = 'auto';
                    e.target.style.height = e.target.scrollHeight + 'px';
                }}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend(input);
                    }
                }}
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className={`p-3 rounded-xl transition-all flex items-center justify-center mb-0.5 ${
                    input.trim() && !isLoading 
                    ? 'bg-blue-600 text-white shadow-md hover:bg-blue-700 hover:shadow-lg' 
                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                }`}
              >
                <Send size={18} className={input.trim() && !isLoading ? 'transform translate-x-0.5 -translate-y-0.5' : ''} />
              </button>
            </form>
            <div className="text-center mt-3">
               <p className="text-[10px] text-gray-400 uppercase tracking-widest font-mono">Agent Powered by Gemini & Google Maps Integration</p>
            </div>
          </div>
        </footer>
      )}

      <AnimatePresence>
        {confirmAction && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setConfirmAction(null)}>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 relative overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-blue-500"></div>
              <div className="flex items-center gap-3 mb-4">
                <div className="bg-blue-100 text-blue-600 p-2 rounded-full">
                  <AlertCircle size={24} />
                </div>
                <h3 className="text-xl font-semibold text-gray-900">
                  {confirmAction === 'start' ? 'Initiate Search?' : 'Confirm New Search'}
                </h3>
              </div>
              <p className="text-gray-600 mb-6 text-sm leading-relaxed">
                {confirmAction === 'start' 
                  ? 'Are you ready to initiate this search? The agent will now query Google Maps based on your strict constraints and compile the results.'
                  : 'Are you sure you want to clear your current chat and results to start a completely new search?'}
              </p>
              <div className="flex gap-3 justify-end">
                <button 
                  onClick={() => setConfirmAction(null)}
                  className="px-4 py-2 rounded-xl text-gray-700 hover:bg-gray-100 font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmAction === 'start' ? confirmStart : confirmReset}
                  className="px-5 py-2 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors shadow-sm flex items-center gap-2 cursor-pointer"
                >
                  {confirmAction === 'start' ? 'Yes, Search' : 'Yes, Start Over'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
