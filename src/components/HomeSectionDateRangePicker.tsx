import TransactionDateRangeFilter from "./TransactionDateRangeFilter";

export default function HomeSectionDateRangePicker({
  rangeStartISO,
  rangeEndISO,
  onRangeChange,
  endingBalanceForDate,
  ariaLabel = "Choose dates",
  showToday = false,
  fieldLabel = "Dates",
  widgetBanner = false,
}: {
  rangeStartISO: string;
  rangeEndISO: string;
  onRangeChange: (startISO: string, endISO: string) => void;
  endingBalanceForDate?: (dateISO: string) => number;
  ariaLabel?: string;
  showToday?: boolean;
  fieldLabel?: string;
  widgetBanner?: boolean;
}) {
  return (
    <TransactionDateRangeFilter
      rangeStartISO={rangeStartISO}
      rangeEndISO={rangeEndISO}
      onRangeChange={onRangeChange}
      endingBalanceForDate={endingBalanceForDate}
      menuClassName="fety-home-section-date-picker"
      showClearAll={false}
      showToday={showToday}
      appearance="widget"
      fieldLabel={fieldLabel}
      widgetBanner={widgetBanner}
    />
  );
}
