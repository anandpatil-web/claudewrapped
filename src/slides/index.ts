import type { ComponentType } from 'react'
import { S01Beginning, S02Time, S03Prompts, S04Tokens } from './OpeningSlides'
import { S05Peak, S06Obsession, S07Models, S08Universe } from './MiddleSlides'
import { S09DNA, S10Streak, S11Revisions, S12Personality } from './LateSlides'
import { S13Value, S14Sentence, S15Card } from './FinalSlides'

export interface SlideProps {
  active: boolean
  paused: boolean
  onReplay: () => void
}

export interface SlideDef {
  id: string
  title: string
  /** auto-advance after ms; 0 = wait for the user */
  duration: number
  bg: string
  enter: 'circle' | 'right' | 'left' | 'up' | 'down' | 'diagonal' | 'iris' | 'scale'
  Component: ComponentType<SlideProps>
}

export const SLIDES: SlideDef[] = [
  { id: 'beginning', title: 'The beginning', duration: 8000, bg: '#efe8da', enter: 'iris', Component: S01Beginning },
  { id: 'time', title: 'Time together', duration: 10000, bg: '#1430ff', enter: 'circle', Component: S02Time },
  { id: 'prompts', title: 'Your prompt era', duration: 9000, bg: '#0b0b0c', enter: 'up', Component: S03Prompts },
  { id: 'tokens', title: 'Token millionaire', duration: 11000, bg: '#d4ff3f', enter: 'diagonal', Component: S04Tokens },
  { id: 'peak', title: 'Your peak hour', duration: 10000, bg: '#0b0b2b', enter: 'right', Component: S05Peak },
  { id: 'obsession', title: 'Your longest obsession', duration: 9000, bg: '#ff5fa8', enter: 'down', Component: S06Obsession },
  { id: 'models', title: 'Your favourite Claude', duration: 9000, bg: '#f4efe6', enter: 'circle', Component: S07Models },
  { id: 'universe', title: 'Your project universe', duration: 14000, bg: '#05060a', enter: 'scale', Component: S08Universe },
  { id: 'dna', title: 'Your coding DNA', duration: 10000, bg: '#ff4b1f', enter: 'left', Component: S09DNA },
  { id: 'streak', title: 'Your building streak', duration: 10000, bg: '#9ef0c9', enter: 'up', Component: S10Streak },
  { id: 'revisions', title: 'The revision loop', duration: 10000, bg: '#f7f5f0', enter: 'right', Component: S11Revisions },
  { id: 'personality', title: 'Your AI personality', duration: 12000, bg: '#000', enter: 'iris', Component: S12Personality },
  { id: 'value', title: 'The value of your tokens', duration: 12000, bg: '#0f3d2e', enter: 'diagonal', Component: S13Value },
  { id: 'sentence', title: 'Your year in one sentence', duration: 10000, bg: '#0d0c0b', enter: 'scale', Component: S14Sentence },
  { id: 'card', title: 'Your Wrapped card', duration: 0, bg: '#141311', enter: 'circle', Component: S15Card },
]
