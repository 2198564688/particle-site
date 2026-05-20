import { useEffect, useRef, useCallback, useState } from 'react';

export interface AudioData {
  freqData: Uint8Array;
  timeData: Uint8Array;
  leftLevel: number;
  rightLevel: number;
  lowEnergy: number;
  midEnergy: number;
  highEnergy: number;
  sampleRate: number;
  fftSize: number;
}

function disconnectAudioNode(node: AudioNode | null) {
  if (!node) return;
  try {
    node.disconnect();
  } catch {
    return;
  }
}

export function useAudioAnalyser() {
  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const splitterRef = useRef<ChannelSplitterNode | null>(null);
  const leftAnalyserRef = useRef<AnalyserNode | null>(null);
  const rightAnalyserRef = useRef<AnalyserNode | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  useEffect(() => () => {
    audioRef.current?.pause();
    audioRef.current = null;
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    disconnectAudioNode(sourceRef.current);
    disconnectAudioNode(analyserRef.current);
    disconnectAudioNode(splitterRef.current);
    disconnectAudioNode(leftAnalyserRef.current);
    disconnectAudioNode(rightAnalyserRef.current);
    const ctx = ctxRef.current;
    if (ctx && ctx.state !== 'closed') {
      void ctx.close().catch(() => undefined);
    }
  }, []);

  const getData = useCallback((): AudioData | null => {
    const analyser = analyserRef.current;
    const leftA = leftAnalyserRef.current;
    const rightA = rightAnalyserRef.current;
    if (!analyser || !leftA || !rightA) return null;

    const fftSize = analyser.fftSize;
    const freqData = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(freqData);

    const timeData = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteTimeDomainData(timeData);

    const leftData = new Uint8Array(leftA.frequencyBinCount);
    leftA.getByteFrequencyData(leftData);
    const leftLevel = leftData.reduce((a, b) => a + b, 0) / leftData.length / 255;

    const rightData = new Uint8Array(rightA.frequencyBinCount);
    rightA.getByteFrequencyData(rightData);
    const rightLevel = rightData.reduce((a, b) => a + b, 0) / rightData.length / 255;

    const bins = freqData.length;
    const lowEnd = Math.floor(bins * 0.1);
    const midStart = lowEnd;
    const midEnd = Math.floor(bins * 0.5);
    const highStart = midEnd;

    let lowSum = 0, midSum = 0, highSum = 0;
    for (let i = 0; i < lowEnd; i++) lowSum += freqData[i];
    for (let i = midStart; i < midEnd; i++) midSum += freqData[i];
    for (let i = highStart; i < bins; i++) highSum += freqData[i];

    const lowEnergy = lowSum / (lowEnd || 1) / 255;
    const midEnergy = midSum / (midEnd - midStart || 1) / 255;
    const highEnergy = highSum / (bins - highStart || 1) / 255;

    return {
      freqData,
      timeData,
      leftLevel,
      rightLevel,
      lowEnergy,
      midEnergy,
      highEnergy,
      sampleRate: analyser.context.sampleRate,
      fftSize,
    };
  }, []);

  const loadAudio = useCallback(async (file: File) => {
    // Clean up previous audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (ctxRef.current) {
      await ctxRef.current.close();
      if (sourceRef.current) {
        disconnectAudioNode(sourceRef.current);
        sourceRef.current = null;
      }
    }

    const ctx = new AudioContext();
    ctxRef.current = ctx;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.8;
    analyserRef.current = analyser;

    const splitter = ctx.createChannelSplitter(2);
    splitterRef.current = splitter;

    const leftA = ctx.createAnalyser();
    leftA.fftSize = 256;
    leftA.smoothingTimeConstant = 0.8;
    leftAnalyserRef.current = leftA;

    const rightA = ctx.createAnalyser();
    rightA.fftSize = 256;
    rightA.smoothingTimeConstant = 0.8;
    rightAnalyserRef.current = rightA;

    const url = URL.createObjectURL(file);
    audioUrlRef.current = url;
    const audio = new Audio(url);
    audio.loop = true;
    audioRef.current = audio;
    const src = ctx.createMediaElementSource(audio);
    sourceRef.current = src;

    src.connect(analyser);
    src.connect(splitter);
    splitter.connect(leftA, 0);
    splitter.connect(rightA, 1);
    analyser.connect(ctx.destination);

    setFileName(file.name);
    await audio.play();
  }, []);

  return { getData, loadAudio, fileName };
}
