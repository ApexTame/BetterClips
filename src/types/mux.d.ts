declare module 'mux.js' {
  interface Segment {
    initSegment: Uint8Array
    data: Uint8Array
  }

  class Transmuxer {
    on(event: 'data', callback: (segment: Segment) => void): void
    push(data: Uint8Array): void
    flush(): void
    dispose(): void
  }

  const muxjs: { mp4: { Transmuxer: typeof Transmuxer } }
  export default muxjs
}
