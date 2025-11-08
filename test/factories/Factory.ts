import UserFactory from './UserFactory';
import DropFactory from './DropFactory';
import WaitlistFactory from './WaitlistFactory';
import ClaimDataFactory from './ClaimDataFactory';

export default abstract class Factory {
  public static user = UserFactory;
  public static drop = DropFactory;
  public static waitlist = WaitlistFactory;
  public static claim = ClaimDataFactory;
}
