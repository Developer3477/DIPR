\version "2.24.0"
\header {
  title = "Monsoon in Raag Megh"
  composer = "Vrindavan Studios"
  arranger = "Rohan Kulkarni"
  copyright = "CC-BY-NC-4.0"
}

global = { \key c \minor \time 7/8 \tempo 4 = 96 }

melody = \relative c'' {
  \global
  \partial 4 g8( aes) |
  c4. bes8 aes g f |
  aes2. g8( f) |
  ees4 f g aes |
  bes2. r8 g |
  aes4 bes c des |
  c2. bes8( aes) |
  g1 \bar "|."
}

bass = \relative c {
  \global
  \partial 4 r4 |
  c2. c4 |
  aes2. aes4 |
  ees2. ees4 |
  g2. g4 \bar "|."
}

\score {
  << \new Staff { \clef treble \melody }
     \new Staff { \clef bass \bass } >>
  \layout {}
  \midi {}
}

% Performance note: the 7/8 pulse groups 3+2+2. Accent the first and fourth
% subdivisions; the aes-g turn in bar 2 should be played as a meend, not a slide.