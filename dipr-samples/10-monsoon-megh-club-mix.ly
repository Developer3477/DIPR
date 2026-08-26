\version "2.24.0"
\header {
  title = "Monsoon in Raag Megh (Club Mix)"
  composer = "Vrindavan Studios"
  arranger = "Rohan Kulkarni"
  copyright = "CC-BY-NC-4.0"
  note = "Derivative of registered parent work. Four-on-the-floor reharmonisation, 128 BPM."
}

global = { \key c \minor \time 4/4 \tempo 4 = 128 }

lead = \relative c'' {
  \global
  g8 aes c4 bes8 aes g4 |
  aes2 g2 |
  ees4 f g aes |
  bes2 r2 |
  aes4 bes c des |
  c2 bes2 |
  g1 \bar "|."
}

kick = \drummode { \global bd4 bd4 bd4 bd4 | bd4 bd4 bd4 bd4 \bar "|." }
hat  = \drummode { \global hh8 hh8 hh8 hh8 hh8 hh8 hh8 hh8 | hh8 hh8 hh8 hh8 hh8 hh8 hh8 hh8 \bar "|." }

\score {
  <<
    \new Staff { \clef treble \lead }
    \new DrumStaff << \new DrumVoice { \kick } \new DrumVoice { \hat } >>
  >>
  \layout {}
  \midi {}
}

% Arranger note: the parent theme is preserved verbatim in bars 1-2 and
% reharmonised from bar 3. Sidechain the lead at 1/8 depth against the kick.