import { describe, expect, it } from 'vitest'
import { diffFromToolCall } from './native-chat-diff'
import { aliasToolInputKeys } from './native-chat-tool-input-alias'

describe('aliasToolInputKeys', () => {
  it('maps a capitalised Path and leaves a canonical one alone', () => {
    expect(aliasToolInputKeys({ Path: '/p/a.cc', StartLine: 1 })).toEqual({
      file_path: '/p/a.cc',
      StartLine: 1
    })
    expect(aliasToolInputKeys({ path: '/p/a.cc' })).toEqual({ path: '/p/a.cc' })
  })

  it('maps every Edits entry to the pair the diff reader takes', () => {
    const input = { Path: '/p/a.cc', Edits: [{ Target: 'one', Replacement: 'ONE' }] }

    expect(diffFromToolCall('edit_file', input)).toEqual([
      { kind: 'meta', text: '/p/a.cc' },
      { kind: 'del', text: 'one' },
      { kind: 'add', text: 'ONE' }
    ])
  })

  it('reads a whole-file rewrite as an addition', () => {
    const input = { Path: '/p/a.cc', Replacement: 'one\ntwo' }

    expect(diffFromToolCall('edit_file', input)).toEqual([
      { kind: 'meta', text: '/p/a.cc' },
      { kind: 'add', text: 'one' },
      { kind: 'add', text: 'two' }
    ])
  })

  it('keeps the entries of a multi-edit call in order', () => {
    const input = {
      Path: '/p/a.cc',
      Edits: [
        { Target: 'one', Replacement: 'ONE' },
        { Target: 'two', Replacement: 'TWO' }
      ]
    }

    expect(diffFromToolCall('edit_file', input)?.filter((line) => line.kind !== 'meta')).toEqual([
      { kind: 'del', text: 'one' },
      { kind: 'add', text: 'ONE' },
      { kind: 'del', text: 'two' },
      { kind: 'add', text: 'TWO' }
    ])
  })
})
