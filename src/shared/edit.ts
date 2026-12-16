export const profileFields={name:["Name",50],description:["Bio",160],location:["Location",30],url:["Website",100]} as const;
export type Field=keyof typeof profileFields;
export const names=Object.keys(profileFields) as Field[];
export type Values=Partial<Record<Field,string>>;
export type Changes={original:Values;value:Values};
