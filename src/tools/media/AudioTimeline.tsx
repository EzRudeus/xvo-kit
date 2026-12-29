import {useEffect, useRef, useState} from 'react';
import {computeWaveformPeaks, sampleSpectrogramColor, audioBufferToWavBlob, type AudioBufferData, type SpectrogramColorMap, type computeSpectrogram} from '../../engines/audio-dsp';
import {formatBytes} from './m10-1-shared';
import './audio-timeline.css';

type Spectrum = ReturnType<typeof computeSpectrogram>;
interface Props {
  file: File;
  buffer: AudioBufferData;
  exportPng: (canvas: HTMLCanvasElement | null, name:string) => void;
  spectrum?: Spectrum;
  palette?: SpectrogramColorMap;
  floor?: number;
}

export function AudioTimeline({file,buffer,exportPng,spectrum,palette='viridis',floor=-80}:Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const chart = useRef<HTMLCanvasElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const [error,setError] = useState(false);
  useEffect(() => {
    const player=audio.current!;
    let url=URL.createObjectURL(file);
    let fallback=false;
    setError(false);
    player.onerror=()=>{
      if(fallback){ setError(true); return; }
      fallback=true;
      URL.revokeObjectURL(url);
      url=URL.createObjectURL(audioBufferToWavBlob(buffer,16));
      player.src=url;
    };
    player.src=url;
    return ()=>{
      player.onerror=null;
      player.pause();
      player.removeAttribute('src');
      player.load();
      URL.revokeObjectURL(url);
    };
  },[file,buffer]);

  useEffect(()=>{
    const canvas=chart.current!;
    const ctx=canvas.getContext('2d');
    if(!ctx) return;
    const player=audio.current!;
    const {width,height}=canvas;
    if(!spectrum){
      ctx.fillStyle='#191817';
      ctx.fillRect(0,0,width,height);
      ctx.fillStyle='#eeeae2';
      computeWaveformPeaks(buffer,width/3).forEach(({max,min},i)=>{
        ctx.fillRect(i*3,(1-max)*height/2,2,Math.max(1,(max-min)*height/2));
      });
    }
    const strip=document.createElement('canvas');
    let frame=0;
    // Keep a short scrolling history. Only draw new FFT columns during
    // playback and reconstruct the visible window after a seek.
    let last=-1;
    const draw=()=>{
      cancelAnimationFrame(frame);
      const progress=player.duration ? Math.min(1,player.currentTime/player.duration) : 0;
      if(head.current) head.current.style.left=progress*100+'%';
      if(spectrum){
        const {bins,frames,dbData,maxDb,timeStepSec}=spectrum;
        const current=Math.min(frames-1,Math.floor(player.currentTime/timeStepSec));
        if(last!==current){
          const count=width/3;
          const advance=last<0 || current<last ? count : Math.min(count,current-last);
          if(advance<count) ctx.drawImage(canvas,-advance*3,0);
          ctx.fillStyle='#15151a';
          ctx.fillRect(width-advance*3,0,advance*3,height);
          const span=Math.max(10,maxDb-floor);
          const pixels=ctx.createImageData(advance,height);
          for(let x=0;x<advance;x++){
            const column=current-advance+1+x;
            if(column<0) continue;
            for(let y=0;y<height;y++){
              const lo=Math.floor(bins*(y/height)**2);
              const hi=Math.max(lo+1,Math.floor(bins*((y+1)/height)**2));
              let peak=floor;
              for(let bin=lo;bin<hi;bin++) peak=Math.max(peak,dbData[column*bins+bin]);
              const offset=((height-y-1)*advance+x)*4;
              pixels.data.set(sampleSpectrogramColor(Math.min(1,(peak-floor)/span),palette),offset);
              pixels.data[offset+3]=255;
            }
          }
          strip.width=advance;
          strip.height=height;
          strip.getContext('2d')?.putImageData(pixels,0,0);
          ctx.imageSmoothingEnabled=false;
          ctx.drawImage(strip,width-advance*3,0,advance*3,height);
          last=current;
        }
      }
      if(!player.paused && !player.ended && !document.hidden) frame=requestAnimationFrame(draw);
    };
    const events=['timeupdate','playing','pause','seeked','loadedmetadata','ended'];
    events.forEach(name=>player.addEventListener(name,draw));
    document.addEventListener('visibilitychange',draw);
    draw();
    return ()=>{
      cancelAnimationFrame(frame);
      events.forEach(name=>player.removeEventListener(name,draw));
      document.removeEventListener('visibilitychange',draw);
    };
  },[buffer,spectrum,palette,floor]);

  return <section className="audio-monitor">
    <header><div><strong>{file.name}</strong><small>{formatBytes(file.size)}</small></div>
      {spectrum ? <b>Live spectrogram</b> : <button type="button" onClick={()=>exportPng(chart.current,'waveform.png')}>↓ Waveform PNG</button>}
    </header>
    <div className="audio-chart" onClick={event=>{
      const player=audio.current!;
      const box=event.currentTarget.getBoundingClientRect();
      if(Number.isFinite(player.duration)) player.currentTime=player.duration*(event.clientX-box.left)/box.width;
    }}>
      <canvas ref={chart} width={1200} height={192} aria-label={spectrum?'Current frequency levels':'Audio waveform'}/>
      {!spectrum && <span ref={head}/>}
    </div>
    <audio controls ref={audio} aria-label={'Play '+file.name} />
    {error && <p role="alert">Playback unavailable for this recording.</p>}
  </section>;
}
