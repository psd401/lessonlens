# Files

- [LessonLens system architecture and product invariants](overview.md) - End-to-end view of the three-part LessonLens system (macOS app, Cloud Run Gemini proxy on Vertex AI, shared prompt module), its analyze and video request flows, and the non-negotiable invariants (no backend user data, Vertex AI only, on-device transcription, domain lock, coaching-not-evaluation copy, no infrastructure identifiers in public source).
