import type {KaldiRecognizer, Model} from 'vosk-browser';

export type VoicePhase = 'preparing' | 'permission' | 'listening' | 'finishing';
type VoiceEvents = {
  phase: (phase: VoicePhase) => void;
  text: (transcript: string) => void;
  end: (message: string) => void;
};

// One lazy model per tab. Microphone tracks and recognizers belong to individual sessions.
let spanishModel: Promise<Model> | undefined;
function loadSpanish() {
  if (!spanishModel) {
    spanishModel = import('vosk-browser').then(({Model}) => new Promise<Model>((resolve,reject) => {
      const model = new Model('/voz/es-0.42.tar.gz', -1);
      const fail = () => reject(new Error('No se pudo cargar el modelo de voz. Vuelve a intentar el dictado.'));
      const timer = window.setTimeout(fail, 90000);
      model.on('load', event => {
        clearTimeout(timer);
        if (event.event === 'load' && event.result) resolve(model);
        else fail();
      });
      model.addEventListener('error', () => { clearTimeout(timer); fail(); }, {once:true});
    })).catch(error => { spanishModel = undefined; throw error; });
  }
  return spanishModel;
}

function microphoneError(error: unknown) {
  if (error instanceof DOMException) {
    if (['NotAllowedError','SecurityError'].includes(error.name)) return 'Permite el micrófono en los permisos del sitio y vuelve a pulsar Dictar.';
    if (error.name === 'NotFoundError') return 'No se encontró un micrófono. Conecta uno y vuelve a intentarlo.';
    if (error.name === 'NotReadableError') return 'No se pudo abrir el micrófono. Revisa que esté disponible.';
  }
  return error instanceof Error && error.message.includes('modelo de voz') ? error.message : 'El dictado se interrumpió. Puedes revisar el texto y volver a intentarlo.';
}

export class DictationSession {
  private closed = false;
  private stopping = false;
  private finalRequested = false;
  private pendingChunks = 0;
  private confirmed = '';
  private partial = '';
  private endMessage = '';
  private deadline?: number;
  private audio?: AudioContext;
  private stream?: MediaStream;
  private capture?: AudioWorkletNode;
  private recognizer?: KaldiRecognizer;

  constructor(private events: VoiceEvents) {}

  async start() {
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext || !window.AudioWorkletNode) {
        this.complete('El dictado necesita un navegador con acceso al micrófono. Abre StudyAgent en localhost o HTTPS.');
        return;
      }
      const audio = this.audio = new AudioContext();
      await audio.resume();
      if (this.closed) return;
      const [model] = await Promise.all([loadSpanish(), audio.audioWorklet.addModule('/voz/captura.js')]);
      if (this.closed) return;
      this.events.phase('permission');
      const stream = await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}});
      if (this.closed) { stream.getTracks().forEach(track => track.stop()); return; }
      this.stream = stream;
      const recognizer = this.recognizer = new model.KaldiRecognizer(audio.sampleRate);
      recognizer.on('error', () => this.complete('Falló el reconocimiento. Puedes retomar el dictado.'));
      recognizer.on('partialresult', event => {
        if (this.closed || event.event !== 'partialresult') return;
        this.pendingChunks--;
        this.partial = event.result.partial;
        this.publish();
      });
      recognizer.on('result', event => {
        if (this.closed || event.event !== 'result') return;
        // The worker replies once per audio block, then once to the final flush.
        const final = this.finalRequested && this.pendingChunks === 0;
        if (!final) this.pendingChunks--;
        const words = event.result.text.trim() || (final ? this.partial : '');
        this.confirmed = [this.confirmed, words].filter(Boolean).join(' ');
        this.partial = '';
        this.publish();
        if (final) this.complete(this.endMessage || (this.confirmed ? '' : 'No se detectaron palabras. Prueba de nuevo.'));
      });
      const capture = this.capture = new AudioWorkletNode(audio,'studyagent-dictation',{channelCount:1,channelCountMode:'explicit'});
      capture.port.onmessage = ({data}: MessageEvent<Float32Array | null>) => {
        if (this.closed) return;
        if (data === null) {
          this.finalRequested = true;
          recognizer.retrieveFinalResult();
        } else {
          this.pendingChunks++;
          recognizer.acceptWaveformFloat(data,audio.sampleRate);
        }
      };
      capture.onprocessorerror = () => this.complete('Se interrumpió el audio. Puedes retomar el dictado.');
      stream.getAudioTracks()[0].onended = () => this.stop('Se desconectó el micrófono.');
      audio.createMediaStreamSource(stream).connect(capture);
      capture.connect(audio.destination);
      this.events.phase('listening');
    } catch (error) {
      if (!this.closed) this.complete(microphoneError(error));
    }
  }

  private publish() {
    this.events.text([this.confirmed,this.partial].filter(Boolean).join(' '));
  }

  stop(message = '') {
    if (this.closed || this.stopping) return;
    if (!this.capture) { this.complete(message); return; }
    this.stopping = true;
    this.endMessage = message;
    this.events.phase('finishing');
    this.stream?.getTracks().forEach(track => track.stop());
    this.capture.port.postMessage('finish');
    this.deadline = window.setTimeout(() => this.complete(message || 'Revisa las últimas palabras antes de enviar.'),5000);
  }

  private complete(message: string) {
    if (this.closed) return;
    this.dispose();
    this.events.end(message);
  }

  dispose() {
    this.closed = true;
    clearTimeout(this.deadline);
    this.stream?.getTracks().forEach(track => track.stop());
    this.capture?.disconnect();
    this.capture?.port.close();
    this.recognizer?.remove();
    if (this.audio && this.audio.state !== 'closed') void this.audio.close().catch(()=>{});
  }
}
