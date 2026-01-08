
import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, GenerateContentResponse } from '@google/genai';
import { CoachConfig, Message, WorkoutStats } from './types';
import Dashboard from './components/Dashboard';
import Settings from './components/Settings';

const App: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    { 
      role: 'model', 
      text: "Protocol initialized. FitSyn Elite is active. I am monitoring your biomechanical trends and nutritional synergy. How shall we optimize your performance today?", 
      timestamp: new Date() 
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isButtonActive, setIsButtonActive] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  
  const [config, setConfig] = useState<CoachConfig>({
    intensity: 'High',
    style: 'Technical',
    useSearch: true,
    generateVisuals: true,
    modelType: 'flash' 
  });
  
  const [stats, setStats] = useState<WorkoutStats>({
    duration: 0,
    calories: 0,
    heartRate: 72,
    totalVolume: 0,
    intensityScore: 0
  });

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, streamingText]);

  // Simulated live metrics
  useEffect(() => {
    const timer = setInterval(() => {
      setStats(prev => {
        const hRBase = isTyping ? 94 : 70;
        const newHR = hRBase + Math.floor(Math.random() * 10);
        return {
          ...prev,
          duration: prev.duration + 1,
          heartRate: newHR,
          intensityScore: Math.min(100, Math.max(0, prev.intensityScore + (isTyping ? 0.4 : -0.1)))
        };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isTyping]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const handleSendMessage = async (userText: string = input) => {
    const textToSend = userText || input;
    if (!textToSend.trim() || isTyping) return;

    setIsButtonActive(true);
    setTimeout(() => setIsButtonActive(false), 300);

    const userMsg: Message = { 
      role: 'user', 
      text: textToSend, 
      timestamp: new Date(),
      isPending: true 
    };
    
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);
    setStreamingText('');

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const isVisualRequest = textToSend.toLowerCase().match(/(show me|visualize|diagram|demonstrate|what does.*look like|generate.*image|anatomical)/);

      if (isVisualRequest) {
        const imgResponse = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: { 
            parts: [{ 
              text: `Hyper-professional fitness instruction visualization of: ${textToSend}. 
              Focus on anatomical precision, elite athlete form, cinematic lighting, dark technical background. High resolution 4k.` 
            }] 
          },
          config: { imageConfig: { aspectRatio: "16:9" } }
        });

        let imageUrl = '';
        let coachText = "";
        for (const part of imgResponse.candidates[0].content.parts) {
          if (part.inlineData) imageUrl = `data:image/png;base64,${part.inlineData.data}`;
          else if (part.text) coachText = part.text;
        }

        setMessages(prev => {
          const newMsgs = [...prev];
          const lastUser = newMsgs.filter(m => m.role === 'user').pop();
          if (lastUser) lastUser.isPending = false;
          return [...newMsgs, { role: 'model', text: coachText || "Visualization cycle complete. Review anatomical alignment below.", imageUrl, timestamp: new Date() }];
        });
      } else {
        const result = await ai.models.generateContentStream({
          model: 'gemini-3-flash-preview', 
          contents: [{ role: 'user', parts: [{ text: textToSend }] }],
          config: {
            systemInstruction: `You are FitSyn Elite, a world-class AI fitness coach and performance scientist. 
            Tone: ${config.style}. Target Intensity: ${config.intensity}. 
            Provide concise, high-impact, professional responses. Use technical terminology (biomechanics, hypertrophy, macros) correctly.
            Format workout routines with clean bullet points and clear sets/reps. Always prioritize metabolic safety.`,
            tools: config.useSearch ? [{ googleSearch: {} }] : [],
            thinkingConfig: { thinkingBudget: 0 }
          }
        });

        let accumulatedText = '';
        let groundingLinks: { title: string; uri: string }[] = [];

        for await (const chunk of result) {
          const text = chunk.text || "";
          accumulatedText += text;
          setStreamingText(accumulatedText);
          
          const chunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
          if (chunks) {
            chunks.forEach((c: any) => {
              if (c.web) groundingLinks.push({ title: c.web.title, uri: c.web.uri });
            });
          }
        }

        setMessages(prev => {
          const newMsgs = [...prev];
          const lastUser = newMsgs.filter(m => m.role === 'user').pop();
          if (lastUser) lastUser.isPending = false;
          return [...newMsgs, { 
            role: 'model', 
            text: accumulatedText, 
            groundingLinks: groundingLinks.length > 0 ? groundingLinks : undefined, 
            timestamp: new Date() 
          }];
        });
        setStreamingText('');
      }
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { role: 'model', text: "Protocol sync error. Re-initializing elite neural pathways...", timestamp: new Date() }]);
    } finally {
      setIsTyping(false);
    }
  };

  const quickActions = [
    { label: "High-Intensity Blast", icon: "fa-bolt-lightning" },
    { label: "Macro Optimization", icon: "fa-dna" },
    { label: "Biomechanic Check", icon: "fa-microscope" },
    { label: "Recovery Protocol", icon: "fa-battery-full" }
  ];

  return (
    <div className="flex h-screen bg-[#050505] text-zinc-100 overflow-hidden font-sans">
      {/* Sidebar HUD */}
      <aside className="w-80 border-r border-white/5 bg-zinc-950/80 backdrop-blur-3xl flex flex-col hidden lg:flex shadow-2xl relative z-10">
        <div className="h-20 flex items-center px-8 border-b border-white/5 gap-3">
          <div className="relative">
            <div className="w-10 h-10 bg-green-500 rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(34,197,94,0.3)] border border-green-400/30">
              <i className="fas fa-wave-square text-black text-sm"></i>
            </div>
            <div className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-green-500 rounded-full border-[3px] border-[#050505] animate-pulse"></div>
          </div>
          <div>
            <h1 className="text-sm font-black tracking-[0.5em] uppercase text-white leading-none">FitSyn</h1>
            <p className="text-[7px] font-black text-zinc-600 uppercase tracking-widest mt-1.5">Elite Synergy v5.0</p>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto scrollbar-hide">
          <Dashboard stats={stats} onUpdate={setStats} />
          <div className="px-5 py-4">
             <div className="h-px bg-white/5 mb-6"></div>
             <Settings config={config} onChange={setConfig} />
          </div>
        </div>

        <div className="p-6 border-t border-white/5 bg-black/40">
          <div className="flex items-center gap-3 mb-2">
             <div className="w-1.5 h-1.5 rounded-full bg-green-500 shadow-[0_0_10px_#22c55e]"></div>
             <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">CORE ENGINE - GEMINI</span>
          </div>
          <div className="flex justify-between items-center text-[8px] text-zinc-600 font-bold uppercase tracking-widest">
            <span>Neural Sync: Optimal</span>
            <span>Uptime: 99.9%</span>
          </div>
        </div>
      </aside>

      {/* Interface Surface */}
      <main className="flex-1 flex flex-col relative bg-[#050505]">
        {/* Dynamic Backgrounds */}
        <div className="absolute top-[-15%] left-[-15%] w-[50%] h-[50%] bg-green-500/10 rounded-full blur-[180px] pointer-events-none animate-pulse duration-[4000ms]"></div>
        <div className="absolute bottom-[-15%] right-[-15%] w-[50%] h-[50%] bg-emerald-500/5 rounded-full blur-[180px] pointer-events-none"></div>

        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto px-6 lg:px-24 py-12 space-y-12 scrollbar-hide">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} group animate-message`}>
              <div className={`max-w-[85%] lg:max-w-[80%] space-y-3`}>
                <div className={`p-8 rounded-[3rem] text-sm leading-relaxed shadow-2xl transition-all border relative ${
                  m.role === 'user' 
                    ? `bg-zinc-100 text-black font-semibold rounded-tr-none border-transparent ${m.isPending ? 'opacity-40 grayscale' : ''}` 
                    : 'bg-zinc-900/40 backdrop-blur-md border-white/10 text-zinc-200 rounded-tl-none hover:bg-zinc-900/50 group-hover:border-white/20 shadow-green-500/5'
                }`}>
                  {m.text.split('\n').map((line, li) => (
                    <p key={li} className={line.startsWith('-') || line.startsWith('*') ? 'ml-6 list-item mb-2 marker:text-green-500' : 'mb-4 last:mb-0'}>
                      {line.trim()}
                    </p>
                  ))}
                  
                  {m.imageUrl && (
                    <div className="mt-8 rounded-[2.5rem] overflow-hidden border border-white/10 shadow-2xl relative group/img cursor-crosshair">
                      <img src={m.imageUrl} alt="AI Visual" className="w-full object-cover transition-transform duration-1000 group-hover/img:scale-110" />
                      <div className="absolute inset-0 bg-green-500/10 opacity-0 group-hover/img:opacity-100 transition-opacity pointer-events-none"></div>
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/img:opacity-100 transition-all">
                         <div className="w-full h-[1px] bg-green-500/50 absolute animate-[scanline_2s_infinite]"></div>
                      </div>
                      <div className="absolute bottom-6 left-6 flex gap-2">
                        <span className="text-[9px] font-black text-white uppercase tracking-widest bg-black/70 backdrop-blur-xl px-5 py-2 rounded-full border border-white/10">Form Reference Active</span>
                      </div>
                    </div>
                  )}

                  {m.role === 'model' && !m.imageUrl && (
                    <button 
                      onClick={() => copyToClipboard(m.text)}
                      className="absolute top-5 right-8 text-zinc-700 hover:text-green-500 transition-colors"
                      title="Copy Protocol"
                    >
                      <i className="far fa-copy text-sm"></i>
                    </button>
                  )}
                </div>
                
                {m.groundingLinks && (
                  <div className="flex flex-wrap gap-2 mt-4">
                    {m.groundingLinks.map((link, li) => (
                      <a 
                        key={li} 
                        href={link.uri} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="bg-zinc-900/60 hover:bg-green-500/10 border border-white/5 hover:border-green-500/40 px-5 py-3 rounded-[1.5rem] transition-all text-[9px] font-black text-zinc-500 hover:text-green-400 uppercase flex items-center gap-3 group/link shadow-lg shadow-black/20"
                      >
                        <i className="fas fa-dna text-zinc-700 group-hover/link:text-green-500"></i>
                        {link.title}
                      </a>
                    ))}
                  </div>
                )}

                <div className={`flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.4em] ${m.role === 'user' ? 'flex-row-reverse text-zinc-700' : 'text-zinc-600'}`}>
                  <span className={m.role === 'model' ? 'text-green-500' : ''}>{m.role === 'user' ? 'Athlete' : 'FitSyn Engine'}</span>
                  <div className="w-1.5 h-1.5 bg-zinc-800 rounded-full"></div>
                  <span>{m.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
            </div>
          ))}

          {/* Streaming Block */}
          {streamingText && (
            <div className="flex justify-start animate-message">
              <div className="max-w-[85%] lg:max-w-[80%] p-8 rounded-[3rem] bg-zinc-900/40 backdrop-blur-md border border-white/10 text-zinc-200 rounded-tl-none shadow-2xl border-green-500/10">
                {streamingText.split('\n').map((line, li) => (
                    <p key={li} className={line.startsWith('-') || line.startsWith('*') ? 'ml-6 list-item mb-2 marker:text-green-500' : 'mb-4 last:mb-0'}>
                      {line.trim()}
                    </p>
                  ))}
                <span className="inline-block w-2 h-5 bg-green-500 ml-2 animate-pulse rounded-sm"></span>
              </div>
            </div>
          )}

          {isTyping && !streamingText && (
            <div className="flex justify-start animate-message">
              <div className="bg-zinc-900/60 backdrop-blur-2xl border border-green-500/20 px-10 py-7 rounded-[2.5rem] flex items-center gap-8 shadow-2xl sending-glow">
                <div className="flex gap-2.5 items-end h-7">
                  {[1,2,3,4,5].map(v => <div key={v} className="w-1.5 bg-green-500 rounded-full animate-bounce" style={{height: v*5, animationDelay: `${v*0.12}s`}}></div>)}
                </div>
                <span className="text-[11px] font-black text-zinc-400 uppercase tracking-[0.5em]">Synchronizing Response...</span>
              </div>
            </div>
          )}
          <div ref={scrollRef} />
        </div>

        {/* Input Terminal */}
        <div className="p-10 lg:px-24 bg-gradient-to-t from-[#050505] via-[#050505]/98 to-transparent relative z-20">
          {!isTyping && messages.length < 5 && (
            <div className="flex flex-wrap gap-3 mb-10 justify-center animate-message">
              {quickActions.map((action, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(action.label)}
                  className="px-7 py-3.5 bg-zinc-900/50 border border-white/10 hover:border-green-500/50 rounded-full text-[10px] font-black text-zinc-500 hover:text-green-400 transition-all flex items-center gap-4 hover:bg-green-500/5 group/action hover:shadow-[0_0_30px_rgba(34,197,94,0.1)]"
                >
                  <i className={`fas ${action.icon} text-zinc-700 group-hover/action:text-green-500 transition-colors`}></i>
                  {action.label}
                </button>
              ))}
            </div>
          )}

          <div className="max-w-4xl mx-auto relative group">
            <div className="absolute -inset-2 bg-gradient-to-r from-green-500/10 to-emerald-500/10 rounded-[3.5rem] blur-2xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-1000"></div>
            <form 
              onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }} 
              className="relative flex items-center"
            >
              <input 
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Initialize Performance Logic: Protocol audit, nutrient sync, or biomechanics..."
                className="w-full bg-zinc-900/90 backdrop-blur-3xl border border-white/10 rounded-[3rem] py-8 pl-14 pr-32 text-sm font-semibold focus:outline-none focus:border-green-500/40 focus:ring-1 focus:ring-green-500/20 transition-all shadow-[0_40px_80px_-20px_rgba(0,0,0,0.6)] placeholder:text-zinc-800 text-white"
              />
              <button 
                type="submit"
                disabled={!input.trim() || isTyping}
                className={`absolute right-5 w-16 h-16 bg-green-500 rounded-full flex items-center justify-center text-black shadow-[0_0_40px_rgba(34,197,94,0.4)] disabled:opacity-5 transition-all ${isButtonActive ? 'animate-send-ping scale-90' : 'hover:scale-105 active:scale-95'}`}
              >
                <i className="fas fa-arrow-up text-2xl"></i>
              </button>
            </form>
          </div>
          
          <div className="flex justify-center gap-14 mt-10">
             <StatusBadge icon="fa-bolt-lightning" label="NEURAL SPEED: PEAK" />
             <StatusBadge icon="fa-microchip" label="CORE ENGINE - GEMINI" />
             <StatusBadge icon="fa-shield-heart" label="ENCRYPTED BIOMETRICS" />
          </div>
        </div>
      </main>
    </div>
  );
};

const StatusBadge = ({ icon, label }: any) => (
  <div className="flex items-center gap-3.5 text-[10px] font-black text-zinc-700 uppercase tracking-[0.2em] whitespace-nowrap">
    <i className={`fas ${icon} text-[13px] text-zinc-800`}></i>
    {label}
  </div>
);

export default App;
