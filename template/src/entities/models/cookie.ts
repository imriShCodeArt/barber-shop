export type Cookie = {
  name: string;
  value: string;
  attributes: {
    httpOnly: true;
    secure: boolean;
    sameSite: 'lax';
    path: string;
    expires: Date;
  };
};
