import zhCN from "./locales/zh-CN.json"

type FlatKeys<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? `${Prefix}${K}`
    : `${Prefix}${K}.${FlatKeys<T[K]>}`
}[keyof T & string]

export type MessageKey = FlatKeys<typeof zhCN>
