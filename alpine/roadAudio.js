// One looping noise buffer feeds two filters. Gain changes are smoothed to avoid clicks.
export function roadAudio(context,output){
  const buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate)
  const data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=2*Math.random()-1
  const noise=context.createBufferSource()
  noise.buffer=buffer
  noise.loop=true
  function channel(frequency,q){
    const filter=context.createBiquadFilter(),volume=context.createGain()
    filter.type='bandpass'
    filter.frequency.value=frequency
    filter.Q.value=q
    volume.gain.value=0
    noise.connect(filter).connect(volume).connect(output)
    return {volume:volume.gain,pitch:filter.frequency}
  }
  const wind=channel(330,.6),tires=channel(1250,5)
  noise.start()
  return (speed,slip,cabin)=>{
    const t=context.currentTime
    wind.volume.setTargetAtTime(speed*speed*.00055*(cabin?.32:1),t,.18)
    wind.pitch.setTargetAtTime(260+speed*7,t,.15)
    tires.volume.setTargetAtTime(slip*(cabin?2:3.5),t,.06)
    tires.pitch.setTargetAtTime(950+speed*10,t,.07)
  }
}
