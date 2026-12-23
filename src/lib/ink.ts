/** A data color used for text. In the light theme it is darkened so that it stays readable. */
export const ink = (color: string) => `color-mix(in srgb, ${color} var(--ink-mix, 100%), #022c22)`;
