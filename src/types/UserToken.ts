import User from './User';

export default interface UserToken {
  id?: string;
  role?: string;
  rolesACL?: string[];
  name?: string;
  surname?: string;
  email?: string;
  mobile?: string;
  locale?: string;
  language?: string;
  currency?: string;
  userHashID?: string;
  scopes?: string[];
  user?: User;
  activeComponents?: string[]; // for future use
}
