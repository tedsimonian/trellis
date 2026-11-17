import { containerBaseName, containerInASentence, type Container } from '@trellis/domain';

import type { GenerationContext } from './context.js';

export function hasItsOwnName(container: Container): boolean {
  return containerInASentence(container) !== `your ${containerBaseName(container)}`;
}

function sameName(one: Container, other: Container): boolean {
  return one.label.trim().toLowerCase() === other.label.trim().toLowerCase();
}

export function nameRepeatsInTheGarden(context: GenerationContext, container: Container): boolean {
  if (!hasItsOwnName(container)) return false;
  return (context.otherSpaces ?? []).some((other) =>
    other.space.containers.some((existing) => sameName(existing, container)),
  );
}

export function containerInItsSpace(spaceName: string, name: string): string {
  return `${name} in ${spaceName}`;
}

export function containerInTheGarden(context: GenerationContext, container: Container): string {
  const name = containerInASentence(container);
  return nameRepeatsInTheGarden(context, container)
    ? containerInItsSpace(context.space.name, name)
    : name;
}
