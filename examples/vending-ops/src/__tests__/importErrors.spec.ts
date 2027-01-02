import { describe, expect, it } from 'vitest'
import { parseImportErrorLines } from '@/utils/importErrors'

describe('parseImportErrorLines', () => {
  it('returns an empty array for nullish, blank, or separator-only inputs', () => {
    expect(parseImportErrorLines(undefined)).toEqual([])
    expect(parseImportErrorLines(null)).toEqual([])
    expect(parseImportErrorLines('')).toEqual([])
    expect(parseImportErrorLines('   ')).toEqual([])
    expect(parseImportErrorLines('<br/><br><br />')).toEqual([])
  })

  it('splits <br/>, <br>, <BR />, and newline delimiters into trimmed plain lines', () => {
    const raw =
      '很抱歉，导入失败！共 3 条数据格式不正确，错误如下：<br/>' +
      '1、货柜编号 CAB-001 已存在<br>' +
      '2、货道数必须为正整数<BR />' +
      '3、联系电话格式不正确\r\n' +
      '4、所属片区不能为空\n'

    expect(parseImportErrorLines(raw)).toEqual([
      '很抱歉，导入失败！共 3 条数据格式不正确，错误如下：',
      '1、货柜编号 CAB-001 已存在',
      '2、货道数必须为正整数',
      '3、联系电话格式不正确',
      '4、所属片区不能为空',
    ])
  })

  it('preserves raw HTML/script cell strings verbatim as plain text without HTML execution', () => {
    const raw =
      '1、货柜名称 <script>alert("xss")</script> 非法<br/>' +
      '2、地址 <img src=x onerror=alert(1)> 超出长度<br>' +
      '3、备注 <b>未转义标签</b>'

    const lines = parseImportErrorLines(raw)
    expect(lines).toEqual([
      '1、货柜名称 <script>alert("xss")</script> 非法',
      '2、地址 <img src=x onerror=alert(1)> 超出长度',
      '3、备注 <b>未转义标签</b>',
    ])
    expect(lines[0]).toContain('<script>alert("xss")</script>')
    expect(lines[1]).toContain('<img src=x onerror=alert(1)>')
  })
})
