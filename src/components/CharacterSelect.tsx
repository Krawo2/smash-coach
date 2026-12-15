import { CHARACTERS } from '../data/characters';

interface Props {
  value: string | null;
  onChange: (id: string | null) => void;
  placeholder?: string;
  allowEmpty?: boolean;
  id?: string;
}

export function CharacterSelect({ value, onChange, placeholder = 'Charakter wählen', allowEmpty = true, id }: Props) {
  return (
    <select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
      {allowEmpty && <option value="">{placeholder}</option>}
      {CHARACTERS.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}
