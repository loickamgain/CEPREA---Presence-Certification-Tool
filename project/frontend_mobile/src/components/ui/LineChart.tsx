import { useMemo, useState } from "react";
import { LayoutChangeEvent, StyleSheet, View } from "react-native";
import Svg, { Polyline } from "react-native-svg";
import { theme } from "../../theme";

export type LineSeries = {
  key: string;
  color: string;
  data: number[];
};

type LineChartProps = {
  series: LineSeries[];
  height?: number;
};

export function LineChart({ series, height = 180 }: LineChartProps) {
  const [width, setWidth] = useState(0);

  const maxValue = useMemo(() => {
    const values = series.flatMap((s) => s.data);
    return values.length > 0 ? Math.max(...values) : 0;
  }, [series]);

  const handleLayout = (event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  };

  const chartWidth = Math.max(width, 1);
  const chartHeight = height;
  const padding = 12;
  const usableWidth = chartWidth - padding * 2;
  const usableHeight = chartHeight - padding * 2;

  const buildPoints = (data: number[]) => {
    if (data.length === 0) return "";
    if (data.length === 1) {
      const firstValue = data[0] ?? 0;
      const x = padding + usableWidth / 2;
      const y = padding + (maxValue > 0 ? usableHeight - (firstValue / maxValue) * usableHeight : usableHeight / 2);
      return `${x},${y}`;
    }

    return data
      .map((value, index) => {
        const ratio = index / (data.length - 1);
        const x = padding + ratio * usableWidth;
        const y = padding + (maxValue > 0 ? usableHeight - (value / maxValue) * usableHeight : usableHeight / 2);
        return `${x},${y}`;
      })
      .join(" ");
  };

  return (
    <View style={[styles.container, { height }]} onLayout={handleLayout}>
      {width > 0 ? (
        <Svg width={chartWidth} height={chartHeight}>
          {series.map((line) => (
            <Polyline
              key={line.key}
              points={buildPoints(line.data)}
              fill="none"
              stroke={line.color}
              strokeWidth={2}
            />
          ))}
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface
  }
});
