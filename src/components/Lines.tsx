import { Fragment } from 'react'

/** 줄바꿈(\n)을 그대로 보여 주는 텍스트 */
export function Lines({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((l, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {l}
        </Fragment>
      ))}
    </>
  )
}
