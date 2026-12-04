public class SavingsAccount extends Account {

    private static final double INTEREST_RATE = 0.04;

    public SavingsAccount(String accountNumber, String pin, double balance) {
        super(accountNumber, pin, balance);
    }

    @Override
    public String getAccountType() {
        return "Savings Account";
    }

    public String getInterestRateInfo() {
        return (INTEREST_RATE * 100) + "% per year";
    }
}
