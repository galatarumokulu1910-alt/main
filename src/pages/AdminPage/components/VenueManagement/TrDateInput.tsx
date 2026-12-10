import DatePicker, { registerLocale } from 'react-datepicker';
import { tr } from 'date-fns/locale/tr';
import 'react-datepicker/dist/react-datepicker.css';

registerLocale('tr', tr);

interface TrDateInputProps {
    id?: string;
    value: string;
    onChange: (isoDate: string) => void;
    placeholder?: string;
    ariaLabel?: string;
    required?: boolean;
    disabled?: boolean;
    compact?: boolean;
}

function parseIsoToLocalDate(iso: string): Date | null {
    if (!iso) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
    if (!match) return null;
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    if (!y || !m || !d) return null;
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    return Number.isNaN(dt.getTime()) ? null : dt;
}

function formatLocalDateToIso(dt: Date | null): string {
    if (!dt || Number.isNaN(dt.getTime())) return '';
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export default function TrDateInput({
    id,
    value,
    onChange,
    placeholder = 'GG.AA.YYYY',
    ariaLabel,
    required = false,
    disabled = false,
    compact = false,
}: TrDateInputProps) {
    const selected = parseIsoToLocalDate(value);

    return (
        <DatePicker
            id={id}
            selected={selected}
            onChange={(date: Date | null) => onChange(formatLocalDateToIso(date))}
            dateFormat="dd.MM.yyyy"
            locale="tr"
            placeholderText={placeholder}
            ariaLabelledBy={undefined}
            required={required}
            disabled={disabled}
            isClearable={!required && !disabled && Boolean(value)}
            showMonthDropdown
            showYearDropdown
            dropdownMode="select"
            autoComplete="off"
            className={compact ? 'vm-tr-date-input vm-tr-date-input--compact' : 'vm-tr-date-input'}
            wrapperClassName={compact ? 'vm-tr-date-wrap vm-tr-date-wrap--compact' : 'vm-tr-date-wrap'}
            popperClassName="vm-datepicker-popper"
            calendarStartDay={1}
            customInput={
                <input
                    aria-label={ariaLabel}
                    inputMode="numeric"
                />
            }
        />
    );
}
