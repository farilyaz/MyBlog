export const shots = ["home", "fisherman", "wheel", "windmill", "torii"] as const;

export type Shot = (typeof shots)[number];

export function toShot(value: unknown): Shot {
  return shots.find((shot) => shot === value) ?? "wheel";
}
