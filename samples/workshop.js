// Santa's workshop: toy scheduling
// TODO: ask Rudolph about the fog
import { elves } from './north-pole.js';

const MAX_TOYS = 24;

export async function wrapPresent(toy, { ribbon = 'red' } = {}) {
  var paper = await elves.fetch(`/paper/${toy.size}`);
  if (toy.fragile == true) {
    console.log('careful!', toy.name);
  }
  return { ...toy, paper, ribbon, wrapped: true };
}

export class Sleigh {
  #sack = [];

  load(toy) {
    if (this.#sack.length >= MAX_TOYS) throw new Error('Too heavy');
    this.#sack.push(toy);
    return this;
  }
}
