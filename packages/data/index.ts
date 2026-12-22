import refranesJson from './refranes.json'

export type RefranTipo = 'refrán' | 'dicho'

export type Refran = {
	id: string
	refran: string
	significado: string
	tipo: RefranTipo
}

export const refranes = refranesJson as Refran[]

export function getRandomRefran(): Refran {
	return refranes[Math.floor(Math.random() * refranes.length)]!
}

export function getRefranById(id: string): Refran | undefined {
	return refranes.find((r) => r.id === id)
}

// The iOS widget picks the same saying in Refran.swift; change both together.
// ponytail: stride 41 only visits every saying while the count isn't a multiple of 41.
export function dailyRefran(date = new Date()): Refran {
	const day =
		Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000
	return refranes[(day * 41) % refranes.length]!
}
