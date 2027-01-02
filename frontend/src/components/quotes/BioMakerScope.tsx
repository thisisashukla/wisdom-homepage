'use client'

/**
 * The bio maker's lines and moods, given once for the page. The maker sits low on the page (<BioMakerHere />) and can
 * open again beside the lines when a reader copies one or keeps looking (components/offers), already set to that line.
 */
import { createContext, useContext, type ReactNode } from 'react'
import BioMaker, { type BioMakerProps } from './BioMaker'

const Ctx = createContext<Omit<BioMakerProps, 'startId'> | null>(null)

export default function BioMakerScope({ children, ...maker }: Omit<BioMakerProps, 'startId'> & { children: ReactNode }) {
  return <Ctx.Provider value={maker}>{children}</Ctx.Provider>
}

export function BioMakerHere({ startId }: { startId?: string | null }) {
  const maker = useContext(Ctx)
  return maker ? <BioMaker {...maker} startId={startId} /> : null
}
