// keep the N most important coefficients, zero the rest - over all channels at once
//
// "important" = |c| · weight (see weights.ts). one global ranking over every subband of
// every channel: whatever matters least goes first, wherever it is. Cb and Cr carry little
// detail, so their coefficients tend to go first - a bit of what chroma subsampling does,
// for free
//
// the ranking (a sort) is the slow part, so it's done once per transform - after that, any
// budget is just "the first N of the ranking"

/** a set of channels' coefficients, all the same length, with one weight per position */
export interface WeightedCoefficients {
  readonly channels: readonly Float64Array[]
  readonly weights: Float64Array
}

/**
 * every coefficient, most important first - as an index over the channels laid end to end
 * (channel k, position i -> k · length + i)
 */
export function rank({ channels, weights }: WeightedCoefficients): Uint32Array {
  const length = weights.length
  const importance = new Float64Array(channels.length * length)
  for (let k = 0; k < channels.length; k++) {
    for (let i = 0; i < length; i++) {
      importance[k * length + i] = Math.abs(channels[k][i]) * weights[i]
    }
  }
  const order = new Uint32Array(importance.length)
  for (let i = 0; i < order.length; i++) {
    order[i] = i
  }
  return order.sort((a, b) => importance[b] - importance[a])
}

/** the channels with only the first `count` coefficients of the ranking kept, the rest zeroed */
export function keepTop(
  channels: readonly Float64Array[],
  order: Uint32Array,
  count: number,
): Float64Array[] {
  const length = channels[0].length
  const kept = channels.map(() => new Float64Array(length))
  for (let n = 0; n < Math.min(count, order.length); n++) {
    const k = Math.floor(order[n] / length)
    const i = order[n] % length
    kept[k][i] = channels[k][i]
  }
  return kept
}

/** how many of the first `count` coefficients of the ranking belong to each channel */
export function keptPerChannel(order: Uint32Array, count: number, channels: number): number[] {
  const length = order.length / channels
  const perChannel = new Array<number>(channels).fill(0)
  for (let n = 0; n < Math.min(count, order.length); n++) {
    perChannel[Math.floor(order[n] / length)]++
  }
  return perChannel
}
