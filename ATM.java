import java.util.Scanner;

public class ATM implements ATMOperations {

    private Account account;
    private Scanner scanner;

    public ATM(Account account, Scanner scanner) {
        this.account = account;
        this.scanner = scanner;
    }

    @Override
    public void checkBalance() {
        System.out.printf("Current Balance: $%.2f%n", account.getBalance());
    }

    @Override
    public void depositMoney() {
        double amount = readAmount("Enter deposit amount: ");
        if (account.deposit(amount)) {
            System.out.println("Deposit successful.");
            System.out.printf("Updated Balance: $%.2f%n", account.getBalance());
        } else {
            System.out.println("Invalid deposit. Amount must be greater than 0.");
        }
    }

    @Override
    public void withdrawMoney() {
        double amount = readAmount("Enter withdrawal amount: ");
        if (amount <= 0) {
            System.out.println("Invalid withdrawal. Amount must be greater than 0.");
        } else if (amount > account.getBalance()) {
            System.out.println("Insufficient balance.");
        } else {
            account.withdraw(amount);
            System.out.println("Withdrawal successful.");
            System.out.printf("Remaining Balance: $%.2f%n", account.getBalance());
        }
    }

    @Override
    public void changePin() {
        System.out.print("Enter current PIN: ");
        String currentPin = scanner.nextLine().trim();
        if (!account.verifyPin(currentPin)) {
            System.out.println("Incorrect current PIN. PIN not changed.");
            return;
        }

        System.out.print("Enter new 4-digit PIN: ");
        String newPin = scanner.nextLine().trim();
        if (!isValidPin(newPin)) {
            System.out.println("Invalid PIN. It must contain exactly 4 digits.");
            return;
        }

        System.out.print("Confirm new PIN: ");
        String confirmPin = scanner.nextLine().trim();
        if (!newPin.equals(confirmPin)) {
            System.out.println("PINs do not match. PIN not changed.");
            return;
        }

        account.setPin(newPin);
        System.out.println("PIN changed successfully.");
    }

    private boolean isValidPin(String pin) {
        return pin.matches("\\d{4}");
    }

    private double readAmount(String message) {
        System.out.print(message);
        String input = scanner.nextLine().trim();
        try {
            return Double.parseDouble(input);
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    public void start() {
        boolean running = true;
        while (running) {
            System.out.println("\n===== ATM MENU =====");
            System.out.println("1. Check Balance");
            System.out.println("2. Deposit Money");
            System.out.println("3. Withdraw Money");
            System.out.println("4. Change ATM PIN");
            System.out.println("5. Exit");
            System.out.print("Choose an option (1-5): ");

            String choice = scanner.nextLine().trim();

            switch (choice) {
                case "1" -> checkBalance();
                case "2" -> depositMoney();
                case "3" -> withdrawMoney();
                case "4" -> changePin();
                case "5" -> {
                    System.out.println("Thank you for using the ATM. Goodbye!");
                    running = false;
                }
                default -> System.out.println("Invalid option. Please choose 1 to 5.");
            }
        }
    }
}
