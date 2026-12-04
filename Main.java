import java.util.Scanner;

public class Main {

    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);

        // Sample account: number 1001, PIN 1234, balance 5000
        SavingsAccount account = new SavingsAccount("1001", "1234", 5000.00);

        System.out.println("===== WELCOME TO THE ATM SIMULATOR =====");
        System.out.println("Account Type: " + account.getAccountType());

        if (!login(account, scanner)) {
            System.out.println("Account is locked. Please contact your bank.");
            scanner.close();
            return;
        }

        ATM atm = new ATM(account, scanner);
        atm.start();
        scanner.close();
    }

    private static boolean login(Account account, Scanner scanner) {
        while (!account.isLocked()) {
            System.out.print("\nEnter Account Number: ");
            String accountNumber = scanner.nextLine().trim();
            System.out.print("Enter PIN: ");
            String pin = scanner.nextLine().trim();

            if (!account.getAccountNumber().equals(accountNumber)) {
                System.out.println("Invalid account number.");
                account.recordFailedAttempt();
            } else if (account.verifyPin(pin)) {
                account.resetFailedAttempts();
                System.out.println("Login successful!");
                return true;
            } else {
                System.out.println("Incorrect PIN.");
                account.recordFailedAttempt();
            }

            if (account.isLocked()) {
                System.out.println("Too many failed attempts. Account locked.");
            } else {
                System.out.println("Attempts left: " + (3 - account.getFailedAttempts()));
            }
        }
        return false;
    }
}
