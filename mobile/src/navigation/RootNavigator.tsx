import PageTour from '../components/PageTour';
import TransitLine from '../components/TransitLine';
import React, {
  useCallback,
  useState,
} from 'react';

import {
  ActivityIndicator,
  StyleSheet,
  View,
} from 'react-native';

import {
  NavigationContainer,
} from '@react-navigation/native';

import {
  createNativeStackNavigator,
} from '@react-navigation/native-stack';

import {
  useAuth,
} from '../hooks/useAuth';

import BrandLaunch from '../components/BrandLaunch';

import RoleSelectionScreen
  from '../screens/auth/RoleSelectionScreen';

import ParentLogin
  from '../screens/auth/ParentLogin';

import TeacherLoginScreen
  from '../screens/auth/TeacherLoginScreen';

import DriverLogin
  from '../screens/auth/DriverLogin';

import AdminLogin
  from '../screens/auth/AdminLogin';

import ParentNavigator
  from './ParentNavigator';

import TeacherNavigator
  from './TeacherNavigator';

import DriverNavigator
  from './DriverNavigator';

import AdminNavigator
  from './AdminNavigator';

import {
  flushPendingNotificationNavigation,
  navigationRef,
} from './navigationRef';

const Stack =
  createNativeStackNavigator();

/* -------------------------------------------------------------------------- */
/* Loading                                                                    */
/* -------------------------------------------------------------------------- */

export default function RootNavigator() {
  const {
    user,
    loading,
  } = useAuth();

  const [screen,setScreen]=useState('');
  const changed=()=>{setScreen(navigationRef.getCurrentRoute()?.name??'');flushPendingNotificationNavigation()};
  if(loading)return <BrandLaunch/>;
  return (
    <View style={{flex:1}}>
    <NavigationContainer
      ref={
        navigationRef
      }
      onStateChange={changed}
      onReady={() => {
        changed();
      }}
    >
      {!user ? (
        <Stack.Navigator
          initialRouteName="RoleSelection"
          screenOptions={{
            headerShown:
              false,

            animation:
              'fade',

            contentStyle: {
              backgroundColor:
                '#F5F8FB',
            },
          }}
        >
          <Stack.Screen
            name="RoleSelection"
            component={
              RoleSelectionScreen
            }
          />

          <Stack.Screen
            name="ParentLogin"
            component={
              ParentLogin
            }
            options={{
              animation:
                'slide_from_right',
            }}
          />

          <Stack.Screen
            name="TeacherLogin"
            component={
              TeacherLoginScreen
            }
            options={{
              animation:
                'slide_from_right',
            }}
          />

          <Stack.Screen
            name="DriverLogin"
            component={
              DriverLogin
            }
            options={{
              animation:
                'slide_from_right',
            }}
          />

          <Stack.Screen
            name="AdminLogin"
            component={
              AdminLogin
            }
            options={{
              animation:
                'slide_from_right',
            }}
          />
        </Stack.Navigator>
      ) : user.role ===
        'parent' ? (
        <ParentNavigator key={`${user.role}:${user.id}:${user.school_id ?? ''}`} />
      ) : user.role ===
        'teacher' ? (
        <TeacherNavigator key={`${user.role}:${user.id}:${user.school_id ?? ''}`} />
      ) : user.role ===
        'driver' ? (
        <DriverNavigator key={`${user.role}:${user.id}:${user.school_id ?? ''}`} />
      ) : (
        <AdminNavigator key={`${user.role}:${user.id}:${user.school_id ?? ''}`} />
      )}
    </NavigationContainer>
    {user&&screen&&/^(Admin|Parent|Teacher|Driver|StudentTrack)/.test(screen)&&<PageTour key={user.role+user.id+screen} account={user.role+'.'+user.id} screen={screen}/>}
    {!/Map|Tracking|Camera|Navigation/i.test(screen)&&<TransitLine login={!user}/>}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Styles                                                                     */
/* -------------------------------------------------------------------------- */

const styles =
  StyleSheet.create({
    loading: {
      flex:
        1,

      justifyContent:
        'center',

      alignItems:
        'center',

      backgroundColor:
        '#F5F8FB',
    },
  });