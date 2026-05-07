import React from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid,
} from 'recharts';

// Editorial palette — looks at home on the cream "paper" background
const PALETTE = ['#c9a253', '#b8593a', '#6b8e5a', '#6f8ea8', '#c97a8a', '#7b6c8c', '#a89060', '#5a7a6a'];

const TICK_STYLE = { fontFamily: 'Inter, sans-serif', fontSize: 11, fill: '#333' };
const LABEL_STYLE = { fontFamily: 'JetBrains Mono, monospace', fontSize: 10, fill: '#555', textTransform: 'uppercase', letterSpacing: '0.08em' };

export default function ChartRenderer({ spec, width = 480, height = 320 }) {
  if (!spec || !spec.data || spec.data.length === 0) {
    return <div style={{ padding: 20, color: '#888' }}>No data to render.</div>;
  }

  const type = spec.chart_type;
  const data = spec.data;

  if (type === 'pie' || type === 'donut') {
    return (
      <ResponsiveContainer width={width} height={height}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            outerRadius={Math.min(width, height) / 3}
            innerRadius={type === 'donut' ? Math.min(width, height) / 5 : 0}
            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
            labelLine={false}
            stroke="#f4ede0"
            strokeWidth={2}
          >
            {data.map((_, i) => (
              <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
            ))}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  if (type === 'horizontal_bar') {
    return (
      <ResponsiveContainer width={width} height={height}>
        <BarChart data={data} layout="vertical" margin={{ top: 10, right: 30, left: 30, bottom: 10 }}>
          <CartesianGrid stroke="#e0d8c8" strokeDasharray="2 2" />
          <XAxis type="number" tick={TICK_STYLE} label={{ value: spec.x_label, position: 'insideBottom', offset: -5, style: LABEL_STYLE }} />
          <YAxis dataKey="name" type="category" tick={TICK_STYLE} width={120} />
          <Tooltip />
          <Bar dataKey="value" fill={PALETTE[0]} radius={[0, 2, 2, 0]} />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if (type === 'line') {
    return (
      <ResponsiveContainer width={width} height={height}>
        <LineChart data={data} margin={{ top: 10, right: 30, left: 10, bottom: 30 }}>
          <CartesianGrid stroke="#e0d8c8" strokeDasharray="2 2" />
          <XAxis dataKey="name" tick={TICK_STYLE} label={{ value: spec.x_label, position: 'insideBottom', offset: -10, style: LABEL_STYLE }} />
          <YAxis tick={TICK_STYLE} label={{ value: spec.y_label, angle: -90, position: 'insideLeft', style: LABEL_STYLE }} />
          <Tooltip />
          <Line type="monotone" dataKey="value" stroke={PALETTE[1]} strokeWidth={2.5} dot={{ fill: PALETTE[1], r: 4 }} />
        </LineChart>
      </ResponsiveContainer>
    );
  }

  if (type === 'stacked_bar') {
    // For stacked we need keys other than 'name' and 'value'
    const keys = Object.keys(data[0] || {}).filter((k) => k !== 'name');
    return (
      <ResponsiveContainer width={width} height={height}>
        <BarChart data={data} margin={{ top: 10, right: 30, left: 10, bottom: 30 }}>
          <CartesianGrid stroke="#e0d8c8" strokeDasharray="2 2" />
          <XAxis dataKey="name" tick={TICK_STYLE} />
          <YAxis tick={TICK_STYLE} />
          <Tooltip />
          <Legend wrapperStyle={LABEL_STYLE} />
          {keys.map((k, i) => (
            <Bar key={k} dataKey={k} stackId="a" fill={PALETTE[i % PALETTE.length]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    );
  }

  // default: vertical bar
  return (
    <ResponsiveContainer width={width} height={height}>
      <BarChart data={data} margin={{ top: 10, right: 30, left: 10, bottom: 30 }}>
        <CartesianGrid stroke="#e0d8c8" strokeDasharray="2 2" />
        <XAxis dataKey="name" tick={TICK_STYLE} label={{ value: spec.x_label, position: 'insideBottom', offset: -10, style: LABEL_STYLE }} />
        <YAxis tick={TICK_STYLE} label={{ value: spec.y_label, angle: -90, position: 'insideLeft', style: LABEL_STYLE }} />
        <Tooltip />
        <Bar dataKey="value" fill={PALETTE[0]} radius={[2, 2, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
