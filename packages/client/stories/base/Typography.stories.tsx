import { type ReactNode } from 'react'
import styled, { useTheme } from 'styled-components'
import { grid, th } from '@coko/client'

import preview from '../../.storybook/preview'

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(8)};
  max-width: 960px;
`

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${grid(4)};
`

const SectionTitle = styled.h2`
  border-bottom: 1px solid ${th('colorBorder')};
  color: ${th('colorTextPlaceholder')};
  font-size: ${th('fontSizeBaseSmall')};
  padding-bottom: ${grid(1)};
  text-transform: uppercase;
`

const Row = styled.div`
  align-items: start;
  display: grid;
  gap: ${grid(4)};
  grid-template-columns: ${grid(50)} minmax(0, 1fr);
`

const Label = styled.div`
  color: ${th('colorTextPlaceholder')};
  display: flex;
  flex-direction: column;
  font-family: ${th('fontInterface')};
  font-size: ${th('fontSizeBaseSmaller')};
  gap: ${grid(0.5)};
`

const Token = styled.code`
  color: ${th('colorText')};
`

const Sample = styled.div<{
  $font: string
  $size: string
  $lineHeight: string
}>`
  font-family: ${({ $font, theme }): string => theme[$font]};
  font-size: ${({ $size, theme }): string => theme[$size]};
  line-height: ${({ $lineHeight, theme }): string => theme[$lineHeight]};
`

const Inline = styled.p`
  font-size: ${th('fontSizeBase')};
  line-height: ${th('lineHeightBase')};
`

const fonts = [
  ['fontInterface', 'Buttons, menus, forms and every other part of the UI'],
  ['fontPageTitle', 'Page titles'],
]

const sizes = [
  ['fontSizeBase', 'lineHeightBase'],
  ['fontSizeBaseSmall', 'lineHeightBaseSmall'],
  ['fontSizeBaseSmaller', 'lineHeightBaseSmaller'],
]

const headingLevels = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const

const pangram = 'The quick brown fox jumps over the lazy dog'

const primaryFamily = (stack: string): string =>
  stack
    .split(',')[0]
    .trim()
    .replace(/^['"]|['"]$/g, '')

const TypographyDisplay = (): ReactNode => {
  const theme = useTheme() as unknown as Record<string, string>

  return (
    <Wrapper>
      <Section>
        <SectionTitle>Font families</SectionTitle>
        {fonts.map(([token, usage]) => (
          <Row key={token}>
            <Label>
              <Token>{token}</Token>
              {usage}
              <strong>{primaryFamily(theme[token])}</strong>
            </Label>
            <Sample
              $font={token}
              $lineHeight="lineHeightBase"
              $size="fontSizeHeading4"
            >
              {pangram}
              <br />
              ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
            </Sample>
          </Row>
        ))}
      </Section>

      <Section>
        <SectionTitle>Headings</SectionTitle>
        {headingLevels.map(Tag => (
          <Row key={Tag}>
            <Label>
              <Token>{Tag}</Token>
              {theme[`fontSizeHeading${Tag.slice(1)}`]}
            </Label>
            <Tag>Heading {Tag.slice(1)}</Tag>
          </Row>
        ))}
      </Section>

      <Section>
        <SectionTitle>Text sizes</SectionTitle>
        {sizes.map(([size, lineHeight]) => (
          <Row key={size}>
            <Label>
              <Token>{size}</Token>
              {theme[size]} / {theme[lineHeight]}
            </Label>
            <Sample $font="fontInterface" $lineHeight={lineHeight} $size={size}>
              {pangram}. {pangram}. {pangram}. {pangram}.
            </Sample>
          </Row>
        ))}
      </Section>

      <Section>
        <SectionTitle>Inline elements</SectionTitle>
        <Inline>
          Text can be <strong>strong</strong>, <b>bold</b>, <em>emphasised</em>,{' '}
          <i>italic</i>, <u>underlined</u>, <mark>marked</mark>,{' '}
          <code>code</code>, <sub>subscript</sub>, <sup>superscript</sup> or a{' '}
          <a href="#typography">link</a>.
        </Inline>
      </Section>
    </Wrapper>
  )
}

const meta = preview.meta({})

/**
 * The font families, headings, text sizes and inline elements defined by the
 * theme and the global styles. Headings get their size and line height from
 * the global styles, so a plain `h1`–`h6` is all that is needed.
 */
export const Typography = meta.story({
  render: () => <TypographyDisplay />,
})
