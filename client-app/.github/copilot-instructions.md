# UI Refactoring Rules (React Native)

Apply these rules when refactoring UI components. Do NOT change business logic.

## 1. Spacing System
Use consistent spacing from theme:

- Section spacing: 16 (spacing.lg)
- Internal padding: 12 (spacing.md)
- Small gaps: 8 (spacing.sm)
- Avoid excessive padding (no large empty areas)

## 2. Layout Consistency
- Align all list items consistently (avatar, text, amount, chevron)
- Use consistent horizontal padding across screens
- Keep vertical rhythm consistent between sections

## 3. Cards and Containers
- Prefer subtle shadows over heavy borders
- Use minimal borders (hairline width only when needed)
- Avoid “boxed” UI — keep layout clean and breathable

## 4. Typography Hierarchy
Follow strict hierarchy:
- Title → bold, larger (sectionTitle / title)
- Subtitle → medium emphasis
- Meta / secondary text → smaller, muted

Avoid mixing font sizes randomly.

## 5. Colors Usage
Use theme colors consistently:

- Primary → main actions (buttons)
- PrimaryDark → highlights
- PrimaryMuted → backgrounds
- Positive → money you receive
- Negative → money you owe

Do NOT mix colors arbitrarily.

## 6. Buttons
- PrimaryButton → main actions only
- Outline → secondary actions
- Full-width for primary actions
- Avoid multiple primary buttons in one view

## 7. Lists (Very Important)
All list items must:
- Have consistent padding (vertical: md, horizontal: lg)
- Align text and icons properly
- Use consistent avatar size
- Keep right-side values aligned (money, chevron)

## 8. Empty States
- Use meaningful messages
- Provide guidance (what user should do next)
- Keep text short and clear

## 9. Icons
- Use consistent icon style (outline preferred)
- Do not mix styles randomly
- Keep icon sizes consistent

## 10. Simplicity Rule
- Reduce visual clutter
- Avoid too many nested containers
- Prefer clean, minimal layout

## IMPORTANT
- Do NOT modify logic or API calls
- Do NOT rename variables unless necessary
- Focus ONLY on UI improvements