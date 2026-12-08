import React, { useState, useRef, useEffect, Component } from 'react';
import { createPortal } from 'react-dom';
import { HexColorPicker } from 'react-colorful';
import './App.css';

// --- Error Boundary to prevent React 18 from blanking the page on crash ---
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("App Crashed:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 40, color: '#ff4757', fontFamily: 'monospace', textAlign: 'center' }}>
          <h2>Something went wrong.</h2>
          <p>An error occurred while dragging. Please refresh the page.</p>
          <pre style={{ textAlign: 'left', background: '#222', padding: 10, borderRadius: 8, marginTop: 20 }}>
            {this.state.error?.toString()}
          </pre>
        </div>
      );
    }
    return this.props.children; 
  }
}

// Helper functions
const hexToRgb = (hex) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
  return result
    ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) }
    : { r: 0, g: 0, b: 0 };
};

const getInterpolatedColor = (stops, t) => {
  if (!stops || stops.length === 0) return { r: 0, g: 0, b: 0 };
  const sorted = [...stops].sort((a, b) => a.pos - b.pos);
  
  if (t <= sorted[0].pos) return hexToRgb(sorted[0].color);
  if (t >= sorted[sorted.length - 1].pos) return hexToRgb(sorted[sorted.length - 1].color);
  
  for (let i = 0; i < sorted.length - 1; i++) {
    const s1 = sorted[i];
    const s2 = sorted[i + 1];
    if (t >= s1.pos && t <= s2.pos) {
      const denominator = s2.pos - s1.pos;
      const localT = denominator === 0 ? 0 : (t - s1.pos) / denominator;
      
      const c1 = hexToRgb(s1.color);
      const c2 = hexToRgb(s2.color);
      return {
        r: Math.round(c1.r + (c2.r - c1.r) * localT),
        g: Math.round(c1.g + (c2.g - c1.g) * localT),
        b: Math.round(c1.b + (c2.b - c1.b) * localT),
      };
    }
  }
  return hexToRgb(sorted[sorted.length - 1].color);
};

const generateId = () => Date.now().toString(36) + Math.random().toString(36).substring(2);

// Custom Popover Color Picker (React Portal)
const PopoverColorPicker = ({ color, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const popoverRef = useRef(null);
  const swatchRef = useRef(null);

  const updateCoords = () => {
    if (swatchRef.current) {
      const rect = swatchRef.current.getBoundingClientRect();
      const top = rect.bottom + 5;
      const left = rect.left;
      
      const adjustedTop = top + 250 > window.innerHeight ? rect.top - 245 : top;
      const adjustedLeft = left + 200 > window.innerWidth ? window.innerWidth - 210 : left;
      
      setCoords({ top: Math.max(10, adjustedTop), left: Math.max(10, adjustedLeft) });
    }
  };

  const handleToggle = () => {
    if (!isOpen) {
      updateCoords();
    }
    setIsOpen(!isOpen);
  };

  useEffect(() => {
    if (!isOpen) return;
    
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target) && swatchRef.current && !swatchRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    
    window.addEventListener('scroll', updateCoords, true);
    window.addEventListener('resize', updateCoords);
    document.addEventListener('mousedown', handleClickOutside);
    
    return () => {
      window.removeEventListener('scroll', updateCoords, true);
      window.removeEventListener('resize', updateCoords);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className="popover-container">
      <button
        ref={swatchRef}
        className="swatch"
        style={{ backgroundColor: color }}
        onClick={handleToggle}
      />
      {isOpen && createPortal(
        (
          <div className="popover" ref={popoverRef} style={{ top: `${coords.top}px`, left: `${coords.left}px` }}>
            <HexColorPicker color={color} onChange={onChange} />
            <input
              type="text"
              className="hex-input"
              value={(color || '').toUpperCase()}
              onChange={(e) => onChange(e.target.value)}
            />
          </div>
        ),
        document.body
      )}
    </div>
  );
};

// Reusable component for Stop Row with RGB inputs
const StopRow = ({ stop, onUpdate, onRemove, canRemove }) => {
  const rgb = hexToRgb(stop.color);

  const handleRgbChange = (channel, val) => {
    const numVal = Math.max(0, Math.min(255, parseInt(val) || 0));
    const newRgb = { ...rgb, [channel]: numVal };
    const hex = `#${newRgb.r.toString(16).padStart(2,'0')}${newRgb.g.toString(16).padStart(2,'0')}${newRgb.b.toString(16).padStart(2,'0')}`;
    onUpdate({ color: hex.toUpperCase() });
  };

  return (
    <div className="stop-control">
      <PopoverColorPicker color={stop.color} onChange={(c) => onUpdate({ color: c })} />
      <div className="rgb-inputs">
        <input type="number" min="0" max="255" value={rgb.r} onChange={(e) => handleRgbChange('r', e.target.value)} />
        <input type="number" min="0" max="255" value={rgb.g} onChange={(e) => handleRgbChange('g', e.target.value)} />
        <input type="number" min="0" max="255" value={rgb.b} onChange={(e) => handleRgbChange('b', e.target.value)} />
      </div>
      <button className="remove-btn" onClick={onRemove} disabled={!canRemove}>X</button>
    </div>
  );
};

// Reusable component for Base Colors with RGB inputs
const BaseColorRow = ({ label, color, onChange }) => {
  const rgb = hexToRgb(color);

  const handleRgbChange = (channel, val) => {
    const numVal = Math.max(0, Math.min(255, parseInt(val) || 0));
    const newRgb = { ...rgb, [channel]: numVal };
    const hex = `#${newRgb.r.toString(16).padStart(2,'0')}${newRgb.g.toString(16).padStart(2,'0')}${newRgb.b.toString(16).padStart(2,'0')}`;
    onChange(hex.toUpperCase());
  };

  return (
    <div className="color-row">
      <label>{label}</label>
      <div className="base-color-controls">
        <PopoverColorPicker color={color} onChange={onChange} />
        <div className="rgb-inputs">
          <input type="number" min="0" max="255" value={rgb.r} onChange={(e) => handleRgbChange('r', e.target.value)} />
          <input type="number" min="0" max="255" value={rgb.g} onChange={(e) => handleRgbChange('g', e.target.value)} />
          <input type="number" min="0" max="255" value={rgb.b} onChange={(e) => handleRgbChange('b', e.target.value)} />
        </div>
      </div>
    </div>
  );
};

function AppInner() {
  const [skinFormat, setSkinFormat] = useState('classic');
  const [bgColor, setBgColor] = useState('#000000');
  const [dotsColor, setDotsColor] = useState('#101010');
  const [peaksColor, setPeaksColor] = useState('#FFFFFF');
  
  const [analyzerStops, setAnalyzerStops] = useState([
    { id: generateId(), pos: 0, color: '#FF0000' },
    { id: generateId(), pos: 1, color: '#0000FF' },
  ]);
  
  const [oscilloscopeStops, setOscilloscopeStops] = useState([
    { id: generateId(), pos: 0, color: '#00FF00' },
    { id: generateId(), pos: 1, color: '#003300' },
  ]);

  const canvasRef = useRef(null);
  const draggingStop = useRef(null);

  useEffect(() => {
    const handleMove = (e) => {
      if (!draggingStop.current) return;
      const bar = document.querySelector(`[data-bar-type="${draggingStop.current.type}"]`);
      if (!bar || !bar.getBoundingClientRect) return;
      
      const rect = bar.getBoundingClientRect();
      const y = e.clientY - rect.top;
      
      let pos = rect.height > 0 ? Math.min(Math.max(0, y / rect.height), 1) : 0;
      
      if (draggingStop.current.type === 'analyzer') {
        setAnalyzerStops(prev => prev.map(s => s.id === draggingStop.current.id ? { ...s, pos } : s));
      } else {
        setOscilloscopeStops(prev => prev.map(s => s.id === draggingStop.current.id ? { ...s, pos } : s));
      }
    };

    const handleUp = () => { draggingStop.current = null; };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return; 
    
    const W = canvas.width;
    const H = canvas.height;

    const anaColors = Array.from({ length: 16 }, (_, i) => getInterpolatedColor(analyzerStops, i / 15));
    const oscColors = Array.from({ length: 5 }, (_, i) => getInterpolatedColor(oscilloscopeStops, i / 4));

    try {
      ctx.fillStyle = bgColor || '#000000';
      ctx.fillRect(0, 0, W, H);

      for (let x = 1; x < W; x += 2) {
        for (let y = 1; y < H; y += 2) {
          ctx.fillStyle = dotsColor || '#000000';
          ctx.fillRect(x, y, 1, 1);
        }
      }

      const numBars = 12;
      const barW = 4;
      const gap = 2;
      const anaH = H * 0.6;
      
      for (let i = 0; i < numBars; i++) {
        const h = Math.floor((Math.sin(i * 0.5) * 0.5 + 0.5) * (anaH * 0.9)) + 2;
        const x = i * (barW + gap) + 2;
        
        for (let y = 0; y < h; y++) {
          const py = anaH - y - 1;
          const colorIndex = Math.min(15, Math.floor((py / anaH) * 16));
          const c = anaColors[colorIndex];
          ctx.fillStyle = `rgb(${c.r}, ${c.g}, ${c.b})`;
          ctx.fillRect(x, py, barW, 1);
        }
        
        const peakY = anaH - h - 2;
        if (peakY >= 0) {
          ctx.fillStyle = peaksColor || '#000000';
          ctx.fillRect(x, peakY, barW, 1);
        }
      }

      const oscYBase = H * 0.8;
      for (let x = 0; x < W; x += 2) {
        const y = Math.floor(Math.sin(x * 0.2 + 2) * 3 + oscYBase);
        const t = (y - (oscYBase - 4)) / 8;
        const colorIndex = Math.min(4, Math.max(0, Math.floor(t * 5)));
        const c = oscColors[colorIndex];
        ctx.fillStyle = `rgb(${c.r}, ${c.g}, ${c.b})`;
        ctx.fillRect(x, y, 2, 1);
      }
    } catch (err) {
      console.error("Canvas rendering error suppressed:", err);
    }
  }, [bgColor, dotsColor, peaksColor, analyzerStops, oscilloscopeStops]);

  const addStop = (type, e) => {
    if (!e.target.getBoundingClientRect) return;
    const rect = e.target.getBoundingClientRect();
    const pos = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0;
    const clampedPos = Math.min(Math.max(0, pos), 1);
    
    // Calculate the existing color at the clicked position
    const currentStops = type === 'analyzer' ? analyzerStops : oscilloscopeStops;
    const c = getInterpolatedColor(currentStops, clampedPos);
    // Convert RGB object to Hex string for the new stop
    const newColor = `#${c.r.toString(16).padStart(2,'0')}${c.g.toString(16).padStart(2,'0')}${c.b.toString(16).padStart(2,'0')}`.toUpperCase();
    
    const newStop = { id: generateId(), pos: clampedPos, color: newColor };
    
    if (type === 'analyzer' && analyzerStops.length < 16) {
      setAnalyzerStops([...analyzerStops, newStop]);
    } else if (type === 'oscilloscope' && oscilloscopeStops.length < 5) {
      setOscilloscopeStops([...oscilloscopeStops, newStop]);
    }
  };

  const updateStop = (type, id, newProps) => {
    const setter = type === 'analyzer' ? setAnalyzerStops : setOscilloscopeStops;
    setter(prev => prev.map(s => (s.id === id ? { ...s, ...newProps } : s)));
  };

  const removeStop = (type, id) => {
    const setter = type === 'analyzer' ? setAnalyzerStops : setOscilloscopeStops;
    setter(prev => (prev.length <= 1 ? prev : prev.filter(s => s.id !== id)));
  };

  const generateModernFile = () => {
    const lines = ['<vis'];

    for (let i = 0; i < 16; i++) {
      const c = getInterpolatedColor(analyzerStops, i / 15);
      lines.push(`\tcolorband${i + 1}="${c.r},${c.g},${c.b}"`);
    }

    const peak = hexToRgb(peaksColor);
    lines.push(`\tcolorbandpeak="${peak.r},${peak.g},${peak.b}"`);

    for (let i = 0; i < 5; i++) {
      const c = getInterpolatedColor(oscilloscopeStops, i / 4);
      lines.push(`\tcolorosc${i + 1}="${c.r},${c.g},${c.b}"`);
    }

    lines.push('/>');

    const content = lines.join('\n') + '\n';
    const blob = new Blob([content], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'viscolor.xml';
    a.click();
    URL.revokeObjectURL(url);
  };

  const generateFile = () => {
    if (skinFormat === 'modern') {
      generateModernFile();
      return;
    }

    const lines = [];
    
    lines.push(`${hexToRgb(bgColor).r},${hexToRgb(bgColor).g},${hexToRgb(bgColor).b}`);
    lines.push(`${hexToRgb(dotsColor).r},${hexToRgb(dotsColor).g},${hexToRgb(dotsColor).b}`);
    
    for (let i = 0; i < 16; i++) {
      const c = getInterpolatedColor(analyzerStops, i / 15);
      lines.push(`${c.r},${c.g},${c.b}`);
    }
    
    for (let i = 0; i < 5; i++) {
      const c = getInterpolatedColor(oscilloscopeStops, i / 4);
      lines.push(`${c.r},${c.g},${c.b}`);
    }
    
    lines.push(`${hexToRgb(peaksColor).r},${hexToRgb(peaksColor).g},${hexToRgb(peaksColor).b}`);
    
    // Trailing newline for an empty 25th line
    lines.push('');

    const content = lines.join('\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'viscolor.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const buildGradientString = (stops) => {
    if (!stops || stops.length === 0) return '';
    return [...stops].sort((a,b) => a.pos - b.pos).map(s => `${s.color} ${s.pos * 100}%`).join(', ');
  };

  const sortedAnalyzerStops = [...analyzerStops].sort((a, b) => a.pos - b.pos);
  const sortedOscilloscopeStops = [...oscilloscopeStops].sort((a, b) => a.pos - b.pos);

  const handleStopMouseDown = (e, type, id) => {
    e.preventDefault(); 
    draggingStop.current = { type, id };
  };

  return (
    <div className="app-container">
      <div className="panel panel-analyzer">
        <h2>
          <span>Analyzer</span>
          <span>{analyzerStops.length}/16</span>
        </h2>
        <div className="editor-wrapper">
          <div 
            className="gradient-bar" 
            data-bar-type="analyzer"
            onClick={(e) => addStop('analyzer', e)}
            style={{ background: `linear-gradient(to bottom, ${buildGradientString(analyzerStops)})` }}
          >
            {analyzerStops.map(s => (
              <div 
                key={s.id} 
                className="stop-marker"
                style={{ top: `${s.pos * 100}%`, backgroundColor: s.color }}
                onMouseDown={(e) => handleStopMouseDown(e, 'analyzer', s.id)}
                onClick={(e) => e.stopPropagation()}
              />
            ))}
          </div>
          <div className="stops-list">
            {sortedAnalyzerStops.map(s => (
              <StopRow 
                key={s.id} 
                stop={s} 
                onUpdate={(props) => updateStop('analyzer', s.id, props)} 
                onRemove={() => removeStop('analyzer', s.id)} 
                canRemove={analyzerStops.length > 1} 
              />
            ))}
          </div>
        </div>
      </div>

      <div className="panel panel-osc">
        <h2>
          <span>Oscilloscope</span>
          <span>{oscilloscopeStops.length}/5</span>
        </h2>
        <div className="editor-wrapper">
          <div 
            className="gradient-bar" 
            data-bar-type="oscilloscope"
            onClick={(e) => addStop('oscilloscope', e)}
            style={{ background: `linear-gradient(to bottom, ${buildGradientString(oscilloscopeStops)})` }}
          >
            {oscilloscopeStops.map(s => (
              <div 
                key={s.id} 
                className="stop-marker"
                style={{ top: `${s.pos * 100}%`, backgroundColor: s.color }}
                onMouseDown={(e) => handleStopMouseDown(e, 'oscilloscope', s.id)}
                onClick={(e) => e.stopPropagation()}
              />
            ))}
          </div>
          <div className="stops-list">
            {sortedOscilloscopeStops.map(s => (
              <StopRow 
                key={s.id} 
                stop={s} 
                onUpdate={(props) => updateStop('oscilloscope', s.id, props)} 
                onRemove={() => removeStop('oscilloscope', s.id)} 
                canRemove={oscilloscopeStops.length > 1} 
              />
            ))}
          </div>
        </div>
      </div>

      <div className="right-column">
        <div className="panel panel-preview">
          <h2>Preview</h2>
          <div className="preview-wrapper">
            <canvas ref={canvasRef} width={76} height={40} className="winamp-canvas"></canvas>
          </div>
        </div>

        <div className="panel panel-base">
          <BaseColorRow label="Background" color={bgColor} onChange={setBgColor} />
          <BaseColorRow label="Dots" color={dotsColor} onChange={setDotsColor} />
          <BaseColorRow label="Peaks" color={peaksColor} onChange={setPeaksColor} />
        </div>
        <p className="format-note">Background and Dots are only applicable for Classic format</p>

        <div className="format-select">
          <span className="format-label">Format:</span>
          <label>
            <input
              type="radio"
              name="skin-format"
              value="classic"
              checked={skinFormat === 'classic'}
              onChange={() => setSkinFormat('classic')}
            />
            Classic
          </label>
          <label>
            <input
              type="radio"
              name="skin-format"
              value="modern"
              checked={skinFormat === 'modern'}
              onChange={() => setSkinFormat('modern')}
            />
            Modern
          </label>
        </div>

        <button className="create-btn" onClick={generateFile}>Create</button>
      </div>

      <footer className="app-footer">
        Winamp Viscolor Editor was vibed by sambaneko. Directions and source available on{' '}
        <a href="https://github.com/sambaneko/winamp-viscolor-editor" target="_blank" rel="noopener noreferrer">Github</a>.
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  );
}
