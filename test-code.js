// Test file for DSXpert extension
// This code can be optimized by replacing the array with a Set for better performance

function findDuplicates(numbers) {
    const duplicates = [];
    const seen = [];
    
    for (let i = 0; i < numbers.length; i++) {
        if (seen.includes(numbers[i])) {
            duplicates.push(numbers[i]);
        } else {
            seen.push(numbers[i]);
        }
    }
    
    return duplicates;
}

// Test the function
const testArray = [1, 2, 3, 4, 2, 5, 6, 3, 7, 8, 1];
console.log("Duplicates:", findDuplicates(testArray));
