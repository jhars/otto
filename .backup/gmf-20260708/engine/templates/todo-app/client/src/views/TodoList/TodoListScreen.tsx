import React, { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, TextInput,
  StyleSheet, ActivityIndicator, Alert,
} from 'react-native';
import { useQuery, useMutation } from '@apollo/client';
import { GET_TODOS, CREATE_TODO, TOGGLE_TODO, DELETE_TODO } from '../../API/todoOperations';

const PRIORITY_COLORS = { high: '#EF4444', medium: '#F59E0B', low: '#10B981' };

export default function TodoListScreen() {
  const [newTitle, setNewTitle] = useState('');
  const { data, loading, refetch } = useQuery(GET_TODOS, {
    variables: { sort: { field: 'createdAt', direction: 'DESC' } },
  });

  const [createTodo] = useMutation(CREATE_TODO, { onCompleted: () => { setNewTitle(''); refetch(); } });
  const [toggleTodo] = useMutation(TOGGLE_TODO, { onCompleted: () => refetch() });
  const [deleteTodo] = useMutation(DELETE_TODO, { onCompleted: () => refetch() });

  const handleAdd = () => {
    if (!newTitle.trim()) return;
    createTodo({ variables: { input: { title: newTitle.trim(), priority: 'medium' } } });
  };

  const handleDelete = (id: number) => {
    Alert.alert('Delete', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteTodo({ variables: { id } }) },
    ]);
  };

  if (loading) return <ActivityIndicator style={styles.loader} size="large" color="#6366F1" />;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Todos</Text>
        <Text style={styles.count}>{data?.todos?.filter((t: any) => !t.completed).length} remaining</Text>
      </View>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Add a new todo..."
          placeholderTextColor="#9CA3AF"
          value={newTitle}
          onChangeText={setNewTitle}
          onSubmitEditing={handleAdd}
          returnKeyType="done"
        />
        <TouchableOpacity style={styles.addBtn} onPress={handleAdd}>
          <Text style={styles.addBtnText}>+</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={data?.todos || []}
        keyExtractor={(item: any) => String(item.id)}
        renderItem={({ item }: { item: any }) => (
          <View style={styles.todoRow}>
            <TouchableOpacity
              style={[styles.checkbox, item.completed && styles.checked]}
              onPress={() => toggleTodo({ variables: { id: item.id } })}
            >
              {item.completed && <Text style={styles.checkmark}>✓</Text>}
            </TouchableOpacity>

            <View style={styles.todoContent}>
              <Text style={[styles.todoTitle, item.completed && styles.completedText]}>
                {item.title}
              </Text>
              {item.description && (
                <Text style={styles.todoDesc}>{item.description}</Text>
              )}
            </View>

            <View style={[styles.priorityBadge, { backgroundColor: PRIORITY_COLORS[item.priority as keyof typeof PRIORITY_COLORS] + '20' }]}>
              <Text style={[styles.priorityText, { color: PRIORITY_COLORS[item.priority as keyof typeof PRIORITY_COLORS] }]}>
                {item.priority}
              </Text>
            </View>

            <TouchableOpacity onPress={() => handleDelete(item.id)} style={styles.deleteBtn}>
              <Text style={styles.deleteText}>×</Text>
            </TouchableOpacity>
          </View>
        )}
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  loader: { flex: 1, justifyContent: 'center' },
  header: { padding: 20, paddingTop: 60, backgroundColor: '#6366F1' },
  title: { fontSize: 28, fontWeight: '700', color: '#FFF' },
  count: { fontSize: 14, color: '#C7D2FE', marginTop: 4 },
  inputRow: { flexDirection: 'row', padding: 16, gap: 8 },
  input: { flex: 1, backgroundColor: '#FFF', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  addBtn: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#6366F1', justifyContent: 'center', alignItems: 'center' },
  addBtnText: { fontSize: 24, color: '#FFF', fontWeight: '600' },
  list: { paddingHorizontal: 16, paddingBottom: 100 },
  todoRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 12, padding: 16, marginBottom: 8, gap: 12, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: '#D1D5DB', justifyContent: 'center', alignItems: 'center' },
  checked: { backgroundColor: '#6366F1', borderColor: '#6366F1' },
  checkmark: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  todoContent: { flex: 1 },
  todoTitle: { fontSize: 16, fontWeight: '500', color: '#1F2937' },
  completedText: { textDecorationLine: 'line-through', color: '#9CA3AF' },
  todoDesc: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  priorityText: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },
  deleteBtn: { padding: 4 },
  deleteText: { fontSize: 20, color: '#D1D5DB', fontWeight: '600' },
});
