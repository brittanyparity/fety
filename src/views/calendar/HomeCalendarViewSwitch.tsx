import WidgetPeriodFilter from "../../components/WidgetPeriodFilter";
import { CALENDAR_VIEW_OPTIONS, type CalView } from "../../lib/calendarView";

export default function HomeCalendarViewSwitch({
  value,
  onChange,
}: {
  value: CalView;
  onChange: (view: CalView) => void;
}) {
  return (
    <WidgetPeriodFilter
      className="fety-home-calendar-view-switch"
      ariaLabel="Calendar view"
      options={CALENDAR_VIEW_OPTIONS}
      value={value}
      onChange={onChange}
    />
  );
}